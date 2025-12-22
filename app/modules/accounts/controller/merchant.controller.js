/**
 * Created by Majid on 5/9/2018.
 */

// const { config } = require('aws-sdk');

const // NodeGeocoder = require('node-geocoder'),
// options = {
//     provider: 'google',
//     // Optional depending on the providers
//     httpAdapter: 'https', // Default
//     apiKey: config.googleMapsAPI, // for Mapquest, OpenCage, Google Premier
//     formatter: null // 'gpx', 'string', ...
// },
// geocoder = NodeGeocoder(options),
    passport = require('passport'),
    moment = require('moment'),
    mongoose = require('mongoose'),
    winston = require('winston'),
    // client = require("mailchimp-marketing"),
    _ = require('lodash'),
    stripe = require('stripe')(config.stripe.secretKey),
    asyncLib = require('async'),
    crypto = require('crypto'),
    multer = require('../../../../config/multer'),
    pushNotification = require('../../../../config/notifications'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library'),
    logController = require('../../logger/controller/logging.controller'),
    accounts = mongoose.model('accounts'),
    // settings = mongoose.model('settings'),
    merchantTypes = mongoose.model('merchantTypes'),
    cities = mongoose.model('cities'),
    orders = mongoose.model('orders'),
    stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts'),
    client = require("@mailchimp/mailchimp_marketing");
// const { config } = require('process');
client.setConfig({
    apiKey: config.mailChimp.api,
    server: config.mailChimp.server,
});

let getSignUpData = (req, res, next) => {

    asyncLib.parallel([
        (merchantTypesCb) => {
            merchantTypes.find({ isArchive: false }, { name: 1 }).then(merchantTypesFound => {
                merchantTypesCb(null, merchantTypesFound);
            }).catch(err => {
                merchantTypesCb(err);
            });
        },
        (citiesCb) => {
            cities.find({ isArchive: false }, { name: 1 }).then(citiesFound => {
                citiesCb(null, citiesFound);
            }).catch(err => {
                citiesCb(err);
            });
        }
    ], (err, results) => {
        if (err) {
            logController.createLog('error', 'high', 'Fetching merchant sign-up data.', 'merchant', null, { err }, req.clientIp);
            return next({ msgCode: 10000 });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'SignUp data fetched successfully.',
                data: {
                    merchantTypes: results[0],
                    cities: results[1]
                }
            });
        }
    });
};

let addMailChimpContact = async(req, res, next) => {
    try {
        const listId = config.mailChimp.audiance.vendor;
        const subscribingUser = {
            firstName: _.startCase(_.trim(req.body.name)),
            lastName: _.startCase(_.trim(req.body.name)),
            email: _.trim(req.body.email.toLowerCase()),
            phone: _.trim(req.body.phoneNumber),
            bName: _.startCase(_.trim(req.body.name)) + " Company",
            address: "23 Abbey Street Derby, DE23 3SJ United Kingdom"
        };
        const response = await client.lists.addListMember(listId, {
            email_address: subscribingUser.email,
            status: "subscribed",
            merge_fields: {
                FNAME: subscribingUser.firstName,
                LNAME: subscribingUser.lastName,
                BNAME: subscribingUser.bName,
                MMERGE3: "Naa Ayikailey Ankrah Hammond",
                PHONE: subscribingUser.phone,
                ADDRESS: subscribingUser.address
            }
        });

        // if (response && response.id) {
        return next();
        // }

        // return next({ msgCode: 10041 });

    } catch (err) {
        winston.error(err);
        return next();
        // return next({ msgCode: 10041 });
    }
};

let uploadMerchantImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.merchantMediumResizeDirectory,
            config.aws.s3.merchantSmallResizeDirectory,
            config.aws.s3.merchantLargeResizeDirectory
        );
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image uploaded successfully.',
            data: { url: req.files[0].location }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 3001 });
    }
};

let signUp = (req, res, next) => {
    const image = _.trim(req.body.image),
        logoImage = _.trim(req.body.logoImage),
        name = _.trim(req.body.name),
        firstName = _.startCase(_.trim(req.body.firstName)),
        lastName = _.startCase(_.trim(req.body.lastName)),
        // merchantTypeId = _.trim(req.body.merchantTypeId),
        // cityId = _.trim(req.body.cityId),
        phoneNumber = _.trim(req.body.phoneNumber),
        // dob = _.trim(req.body.dob),
        email = _.trim(req.body.email.toLowerCase()),
        password = _.trim(req.body.password);

    let checkingNumPrefix = phoneNumber.split('+92');
    if (parseInt(checkingNumPrefix.length) === 1) {
        let removingZero = checkingNumPrefix[0].charAt(0);
        if (removingZero === '0') {
            let letterRemoved = checkingNumPrefix[0].substring(1);
            phoneNumber = '+92' + letterRemoved;
        }
    }

    let filters = {
        $or: [{ isMerchant: true, }, { isSP: true, }],
        $or: [{ email: email }, { 'merchantData.phoneNumber': phoneNumber }]
    };

    return globalLib.saltPassword(password, (err, responseObj) => {
        if (err) {
            return next({ msgCode: 10008 });
        } else {
            // return merchantTypes.count({ _id: merchantTypeId }).then(count => {
            //     if (count === 0) {
            //         throw { msgCode: 10030 };
            //     }

            return accounts.findOne(filters).then(accountFound => {
                if (accountFound && !accountFound.isUser) {
                    if (accountFound && accountFound.isSP) {
                        throw { msgCode: 10040 };
                    }
                    throw { msgCode: 10007 };
                } else {
                    let accountObject = {
                        email: email,
                        'merchantData.name': name,
                        'merchantData.firstName': firstName,
                        'merchantData.lastName': lastName,
                        // 'merchantData.merchantTypeId': merchantTypeId,
                        // 'merchantData.cityId': cityId,
                        'merchantData.phoneNumber': phoneNumber,
                        'merchantData.password': responseObj.password,
                        'merchantData.salt': responseObj.salt,
                        'merchantData.rejectedReasons': [],
                        'merchantData.image': image,
                        'merchantData.logoImage': logoImage,
                        // 'merchantData.dob': dob,
                        'merchantData.joiningDate': moment().unix(),
                        isMerchant: true
                    };
                    return accounts.findOneAndUpdate({ email: email }, { $set: accountObject }, {
                        upsert: true,
                        setDefaultsOnInsert: true,
                        new: true
                    });
                }
            }).then(accountCreated => {
                if (accountCreated) {
                    passport.authenticate('merchant', (err, acct, info) => {
                        if (err) {
                            return next(err);
                        }
                        if (!acct) {
                            return next(info);
                        }
                        req.logIn(acct, (err) => {
                            if (err) {
                                return next(err);
                            }
                            next();
                        });
                    })(req, res, next);
                } else {
                    throw { msgCode: 10008 };
                }
            }).catch(err => {
                console.log(err)
                logController.createLog('error', 'high', 'Creating merchant account.', 'merchant', null, { err }, req.clientIp);
                return next({ msgCode: err.msgCode || 10008 });
            });
        }
    });
};

let loginSuccessResponse = (req, res, next) => {
    /* if (req.user.merchantData.sessionId.indexOf(req.sessionID) === -1) {
     req.user.merchantData.sessionId.push(req.sessionID);
     }*/
    if (!(req.user.merchantData.sessions.find(o => o.deviceToken === req.currentSession.deviceToken))) {
        req.user.merchantData.sessions.push(req.currentSession);
    }
    return responseModule.successResponse(res, {
        success: 1,
        message: 'Account created successfully.',
        data: {
            account: globalLib.generateAccountResponse(req.user, 'merchant')
        }
    });
};

// i replaced the above fucntion with below ====>by aman
// let loginSuccessResponse = async (req, res, next) => {
//     try {
//         const user = req.user;
//         const sessionId = req.sessionID;

//         if (!user || !user.merchantData) {
//             return next({ msgCode: '0004' });
//         }

//         // ✅ Ensure sessions array exists
//         if (!Array.isArray(user.merchantData.sessions)) {
//             user.merchantData.sessions = [];
//         }

//         // ✅ Create session object safely
//         const currentSession = {
//             sessionId: sessionId,
//             deviceToken: req.body.deviceToken || '',
//             deviceType: req.body.deviceType || '',
//             loginAt: new Date()
//         };

//         // ✅ Avoid duplicate sessions
//         const exists = user.merchantData.sessions.find(
//             s => s.sessionId === sessionId
//         );

//         if (!exists) {
//             user.merchantData.sessions.push(currentSession);
//             await user.save(); // 🔥 THIS WAS MISSING
//         }

//         return responseModule.successResponse(res, {
//             success: 1,
//             message: 'Login successful.',
//             data: {
//                 account: globalLib.generateAccountResponse(user, 'merchant')
//             }
//         });

//     } catch (err) {
//         return next({ msgCode: '0004' });
//     }
// };


let forgetPassword = (req, res, next) => {
    let resetPasswordToken = crypto.randomBytes(20).toString('hex');

    let email = _.trim(req.body.email);

    if (!email) {
        return next({ msgCode: 10009 });
    }

    accounts.findOne({ isMerchant: true, email: email }, (err, accountFound) => {
        if (err) {
            logController.createLog('error', 'high', 'Forget password merchant account.', 'merchant', null, { err }, req.clientIp);
            return next({ msgCode: 10015 });
        } else {
            if (!accountFound) {
                return next({ msgCode: 10010 });
            } else {
                let expTime = new Date();
                expTime.setMinutes(expTime.getMinutes() + config.forgetPassCodeExpiryMinutes);
                let forgetPassObject = {
                    'merchantData.resetPasswordTokenExpirationTime': expTime,
                    'merchantData.resetPasswordToken': resetPasswordToken
                };

                accounts.update({ _id: accountFound._id }, { $set: forgetPassObject }, { upsert: true },
                    (err) => {
                        if (err) {
                            return next({ msgCode: 10016 });
                        } else {
                            let vars = {
                                    url: config.vendorURL + '/reset/password/' + resetPasswordToken,
                                    name: accountFound.name
                                },
                                text = 'Infinity Password Reset';
                            globalLib.sendEmail(accountFound.email, text, vars, 'forgot_password');
                            responseModule.successResponse(res, {
                                success: 1,
                                message: 'Forgot password requested, Please check your email',
                                data: {}
                            });
                        }
                    }
                );
            }
        }
    });
};

let resetPassword = (req, res, next) => {

    let resetPasswordToken = _.trim(req.body.token),
        password = _.trim(req.body.password);

    let userObject;

    asyncLib.series([
            (codeCb) => {
                accounts.findOne({
                        isMerchant: true,
                        'merchantData.resetPasswordToken': resetPasswordToken
                    },
                    (err, user) => {
                        if (err) {
                            return codeCb(err);
                        } else {
                            if (!user) {
                                return codeCb({ msgCode: 10012 });
                            } else {
                                return codeCb();
                            }
                        }
                    });
            },
            (expireTimeCb) => {
                accounts.findOne({
                        isMerchant: true,
                        'merchantData.resetPasswordToken': resetPasswordToken,
                        'merchantData.resetPasswordTokenExpirationTime': {
                            $gte: new Date()
                        }
                    },
                    (err, user) => {
                        if (err) {
                            return expireTimeCb(err);
                        } else {
                            if (!user) {
                                return expireTimeCb({ msgCode: 10013 });
                            } else {
                                userObject = user;
                                return expireTimeCb();
                            }
                        }
                    });
            }
        ],
        (err) => {
            if (err) {
                return next({ msgCode: err.msgCode || 10014 });
            } else {
                return globalLib.saltPassword(password, (err, saltPassword) => {
                    return accounts.update({ _id: userObject._id }, {
                            $set: {
                                'merchantData.resetPasswordToken': '',
                                'merchantData.password': saltPassword.password,
                                'merchantData.salt': saltPassword.salt
                            }
                        })
                        .then(passwordUpdated => {
                            return responseModule.successResponse(res, {
                                success: 1,
                                message: 'Password updated successfully',
                                data: {}
                            });
                        }).catch(err => {
                            logController.createLog('error', 'high', 'Password reset.', 'merchant', null, { err }, req.clientIp);
                            return next({ msgCode: err.msgCode || 10014 });
                        });
                });
            }
        }
    );
};

let getProfile = (req, res, next) => {

    return accounts.findOne({ _id: req.user._id }).populate('merchantData.cityId').lean().then(profileFound => {
        if (profileFound) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Profile fetched successfully.',
                data: {
                    profile: {
                        name: profileFound.merchantData.name,
                        email: profileFound.email,
                        phoneNumber: profileFound.merchantData.phoneNumber,
                        image: profileFound.merchantData.image,
                        logoImage: profileFound.merchantData.logoImage,
                        address: profileFound.merchantData.address,
                        long: profileFound.merchantData.currentLocation.coordinates[0],
                        lat: profileFound.merchantData.currentLocation.coordinates[1],
                        timezone: profileFound.merchantData.timezone || 'Europe/London',
                        city: profileFound.merchantData.cityId ? profileFound.merchantData.cityId.name : '',
                        rating: profileFound.merchantData.avgRating,
                        // isAllowPreOrder: profileFound.merchantData.isAllowPreOrder || false,
                        // isMerchantClosed: profileFound.merchantData['isMerchantClosed'] || false,
                        isAllowPreOrder: false,
                        isMerchantClosed: false,
                        tagLine: profileFound.merchantData.tagLine || '',
                        bankInfo: {
                            accountNumber: (profileFound.merchantData.bankInfo) ? profileFound.merchantData.bankInfo.accountNumber : '',
                            routingNumber: (profileFound.merchantData.bankInfo) ? profileFound.merchantData.bankInfo.routingNumber : '',
                            crnNumber: (profileFound.merchantData.bankInfo) ? profileFound.merchantData.bankInfo.crnNumber : ''
                        },
                        documents: profileFound.merchantData.documents || {
                            identityDocumentFront: '',
                            identityDocumentBack: '',
                        },
                        bankAdditionalInfo: profileFound.merchantData.bankAdditionalInfo || {
                            docFront: '',
                            docBack: ''
                        },
                        isAccountCompleted: profileFound.merchantData.isAccountCompleted || false,
                        certificates: profileFound.merchantData.certificates || {
                            firstImage: '',
                            secoundImage: '',
                        }
                    }
                }
            });
        } else {
            throw { msgCode: 10024 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetch merchant profile.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 10024 });
    });
};

let updateProfile = (req, res, next) => {
    const name = _.trim(req.body.name) || null,
        phoneNumber = _.trim(req.body.phoneNumber) || null,
        image = _.trim(req.body.image) || null,
        logoImage = _.trim(req.body.logoImage) || null,
        address = _.trim(req.body.address) || null,
        cityId = _.trim(req.body.cityId) || null,
        long = parseFloat(_.trim(req.body.long)) || null,
        lat = parseFloat(_.trim(req.body.lat)) || null,
        isAllowPreOrder = req.body.isAllowPreOrder || false,
        isMerchantClosed = req.body.isMerchantClosed || false,
        timezone = _.trim(req.body.timezone) || 'Europe/London',
        tagLine = _.trim(req.body.tagLine);

    let updateFields = {},
        cityFilter = {
            isArchive: false,
            $or: [{
                    'areaCoordinatesPolygon': {
                        $geoIntersects: {
                            $geometry: {
                                'type': 'Point',
                                'coordinates': [long, lat]
                            }
                        }
                    }
                },
                {
                    'areaCoordinatesMultiPolygon': {
                        $geoIntersects: {
                            $geometry: {
                                'type': 'Point',
                                'coordinates': [long, lat]
                            }
                        }
                    }
                }
            ]
        };

    if (name) {
        Object.assign(updateFields, { 'merchantData.name': name });
    }

    if (phoneNumber) {
        Object.assign(updateFields, { 'merchantData.phoneNumber': phoneNumber });
    }

    if (image) {
        Object.assign(updateFields, { 'merchantData.image': image });
    }

    if (logoImage) {
        Object.assign(updateFields, { 'merchantData.logoImage': logoImage });
    }

    if (address) {
        Object.assign(updateFields, { 'merchantData.address': address });
    }

    if (long && lat) {
        Object.assign(updateFields, { 'merchantData.currentLocation.coordinates': [long, lat] });
    }

    if (timezone) {
        Object.assign(updateFields, { 'merchantData.timezone': timezone });
    }

    if (tagLine) {
        Object.assign(updateFields, { 'merchantData.tagLine': tagLine });
    }

    Object.assign(updateFields, { 'merchantData.isAllowPreOrder': isAllowPreOrder });
    Object.assign(updateFields, { 'merchantData.isMerchantClosed': isMerchantClosed });

    // return cities.findOne(cityFilter).then(cityFound => {
    // if (cityFound) {
    // if (cityId.toString() === cityFound._id.toString()) {
    // Object.assign(updateFields, { 'merchantData.cityId': cityFound._id });
    // return accounts.findOneAndUpdate({ _id: req.user._id }, { $set: updateFields }, { new: true });
    // } else {
    //     throw { msgCode: 10033 };
    // }
    // } else {
    // throw { msgCode: 10033 };
    // }
    return accounts.findOneAndUpdate({ _id: req.user._id }, { $set: updateFields }, { new: true }).then(profileUpdated => {
        if (profileUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Profile updated successfully.',
                data: {
                    profile: {
                        name: profileUpdated.merchantData.name,
                        phoneNumber: profileUpdated.merchantData.phoneNumber,
                        image: profileUpdated.merchantData.image,
                        address: profileUpdated.merchantData.address,
                        long: profileUpdated.merchantData.currentLocation.coordinates[0],
                        lat: profileUpdated.merchantData.currentLocation.coordinates[1],
                        timezone: profileUpdated.merchantData.timezone,
                        isAllowPreOrder: profileUpdated.merchantData.isAllowPreOrder,
                    }
                }
            });
        } else {
            throw { msgCode: 10021 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update Profile.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 10021 });
    });

};

let changePassword = (req, res, next) => {
    const currentPassword = _.trim(req.body.currentPassword),
        newPassword = _.trim(req.body.newPassword);

    if (currentPassword == newPassword) {
        throw { msgCode: 10028 };
    }

    return accounts.findOne({ _id: req.user._id }).then((merchantFound) => {
        merchantFound.comparePassword(currentPassword, 'merchant', (err, isMatch) => {
            if (err) {
                return next(err);
            }
            if (!isMatch) {
                return next({ msgCode: 10027 });
            } else {
                return globalLib.saltPassword(newPassword, (err, passwordObject) => {
                    if (err) {
                        return next(err);
                    } else {
                        accounts.findOneAndUpdate({ _id: req.user._id }, {
                            $set: {
                                'merchantData.password': passwordObject.password,
                                'merchantData.salt': passwordObject.salt
                            }
                        }).exec();
                        return responseModule.successResponse(res, {
                            success: 1,
                            response: 200,
                            message: 'Password changed successfully.',
                            data: {}
                        });
                    }
                });
            }
        });
    }).catch((err) => {
        logController.createLog('error', 'high', 'Change merchant password.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 10029 });
    });

};

let registerForPushNotification = (req, res, next) => {

    return pushNotification.generateEndPoint(req).then(endPoint => {
        /* if (!endPoint) {
            throw { msgCode: 2004 };
        }*/
        let filter = { _id: req.user._id },
            updatedObj = {};

        updatedObj = {
            // 'merchantData.sessionId': req.sessionID,
            // 'merchantData.deviceType': req.body.deviceType,
            // 'merchantData.deviceToken': req.body.deviceToken,
            // 'merchantData.snsToken': endPoint
            'merchantData.sessions': {
                sessionId: req.sessionID,
                deviceToken: req.body.deviceToken || '',
                deviceType: req.body.deviceType || 'web',
                snsToken: endPoint || ''
            }
        };
        // req.user.merchantData.sessionId = req.sessionID;
        return accounts.findOneAndUpdate(filter, { $addToSet: updatedObj }, { new: true }).then(updatedUser => {
            if (updatedUser) {
                return next();
            } else {
                throw { msgCode: 2005 };
            }
        }).catch(err => {
            throw { msgCode: err.msgCode || 2005 };
        });
    });
};

let getStatement = (req, res, next) => {
    let offset = parseInt(_.trim(req.params.offset)),
        limit = parseInt(_.trim(req.params.limit)),
        startDate = parseInt(_.trim(req.body.startDate)) || null,
        endDate = parseInt(_.trim(req.body.endDate)) || null;

    if (!startDate || !endDate) {
        startDate = moment(new Date((new Date).getFullYear(), (new Date).getMonth(), 1)).unix();
        endDate = moment(new Date((new Date).getFullYear(), (new Date).getMonth() + 1, 0)).unix();
    }

    let filters = {
            status: 7,
            merchantId: req.user._id,
            'orderDateTimes.startTime': { $gte: startDate },
            'orderDateTimes.endTime': { $lte: endDate }
        },
        fields = {
            amounts: 1,
            orderDateTimes: 1
        },
        totalRecords = 0,
        totalReceivableAmount = 0;

    return orders.count(filters).then(count => {
        totalRecords = count;
        return orders.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();
    }).then(ordersFound => {
        ordersFound.forEach(order => {
            order.amountEarned = order.amounts.orderAmount;
            order.appCharges = order.amounts.appChargesAmount;
            order.recievableAmount = parseFloat((order.amounts.orderAmount - order.amounts.appChargesAmount).toFixed(2));
            order.orderDate = order.orderDateTimes.orderDate;
            totalReceivableAmount += order.recievableAmount;
            delete order.amounts;
            delete order.orderDateTimes;
        });
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Statement fetched successfully.',
            data: {
                statements: ordersFound,
                totalRecords: totalRecords,
                totalReceivableAmount: parseFloat(totalReceivableAmount.toFixed(2)),
                startDate: startDate,
                endDate: endDate
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Fetch Merchant Statement.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 10032 });
    });


};

let getMerchantTimings = (req, res, next) => {

    let dayTiming = [];
    let defaultTiming = {};
    return accounts.findOne({ _id: req.user._id }).lean()
        .then(timingFound => {
            if (timingFound) {
                if (timingFound.merchantData.timings && timingFound.merchantData.timings.daysTiming) {
                    timingFound.merchantData.timings.daysTiming.forEach((day) => {
                        dayTiming.push({
                            timings: {
                                openingHour: day.timings.openingHour,
                                openingMin: day.timings.openingMin,
                                closingHour: day.timings.closingHour,
                                closingMin: day.timings.closingMin
                            },
                            day: day.day,
                            enabled: day.enabled
                        });
                    });
                }

                if (timingFound.merchantData.timings && timingFound.merchantData.timings.defaultTimings) {
                    defaultTiming.openingHour = timingFound.merchantData.timings.defaultTimings.openingHour;
                    defaultTiming.openingMin = timingFound.merchantData.timings.defaultTimings.openingMin;
                    defaultTiming.closingHour = timingFound.merchantData.timings.defaultTimings.closingHour;
                    defaultTiming.closingMin = timingFound.merchantData.timings.defaultTimings.closingMin;
                } else {
                    defaultTiming.openingHour = 24;
                    defaultTiming.openingMin = 0;
                    defaultTiming.closingHour = 24;
                    defaultTiming.closingMin = 0;
                }

                let myTimings = {
                    customDaysFlag: (timingFound.merchantData.timings && timingFound.merchantData.timings.customDaysFlag) ? timingFound.merchantData.timings.customDaysFlag : false,
                    openingTime: defaultTiming,
                    daysTiming: dayTiming
                };

                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Profile fetched successfully.',
                    data: {
                        timings: myTimings
                    }
                });
            } else {
                throw { msgCode: 10038 };
            }
        }).catch(err => {
            winston.error(err);
            logController.createLog('error', 'high', 'Fetch merchant profile.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 10038 });
        });
};

let updateMerchantTimings = (req, res, next) => {

    const filter = { _id: req.user._id },
        customDaysFlag = req.body.customDaysFlag ? req.body.customDaysFlag : false,
        openingTiming = req.body.openingTime ? req.body.openingTime : null,
        daysTiming = req.body.daysTiming ? req.body.daysTiming : null;

    if (customDaysFlag && daysTiming == null) {
        return next({ msgCode: 10034 });
    } else if (openingTiming && openingTiming == null) {
        return next({ msgCode: 10035 });
    }

    if (customDaysFlag && daysTiming) {
        let validOpeningTime = true,
            validClosingTime = true;

        _.forEach(openingTiming, (timingObject) => {
            if (timingObject.enabled == true && typeof timingObject.openingTime !== 'number') {
                validOpeningTime = false;
            }

            if (timingObject.enabled == true && typeof timingObject.closingTime !== 'number') {
                validClosingTime = false;
            }
        });

        if (!validOpeningTime) {
            return next({ msgCode: 10036 });
        }

        if (!validClosingTime) {
            return next({ msgCode: 10037 });
        }
    } else if (!customDaysFlag && openingTiming) {
        if (typeof openingTiming.openingHour !== 'number') {
            return next({ msgCode: 10036 });
        } else if (typeof openingTiming.closingHour !== 'number') {
            return next({ msgCode: 10037 });
        }
    } else {
        return next({ msgCode: 10035 });
    }

    req.user.merchantData.timings = {
        customDaysFlag: customDaysFlag,
        defaultTimings: openingTiming,
        daysTiming: daysTiming,
    };

    return accounts.findOneAndUpdate(filter, { $set: { merchantData: req.user.merchantData } }, { new: true }).then(updatedUser => {
        if (updatedUser) {
            let dayTiming = [];
            let defaultTiming = {};

            if (updatedUser.merchantData.timings && updatedUser.merchantData.timings.daysTiming) {
                updatedUser.merchantData.timings.daysTiming.forEach((day) => {
                    dayTiming.push({
                        timings: {
                            openingHour: day.timings.openingHour,
                            openingMin: day.timings.openingMin,
                            closingHour: day.timings.closingHour,
                            closingMin: day.timings.closingMin
                        },
                        day: day.day,
                        enabled: day.enabled
                    });
                });
            }

            if (updatedUser.merchantData.timings && updatedUser.merchantData.timings.defaultTimings) {
                defaultTiming.openingHour = updatedUser.merchantData.timings.defaultTimings.openingHour;
                defaultTiming.openingMin = updatedUser.merchantData.timings.defaultTimings.openingMin;
                defaultTiming.closingHour = updatedUser.merchantData.timings.defaultTimings.closingHour;
                defaultTiming.closingMin = updatedUser.merchantData.timings.defaultTimings.closingMin;
            } else {
                defaultTiming.openingHour = 24;
                defaultTiming.openingMin = 0;
                defaultTiming.closingHour = 24;
                defaultTiming.closingMin = 0;
            }

            let myTimings = {
                customDaysFlag: (updatedUser.merchantData.timings && updatedUser.merchantData.timings.customDaysFlag) ? updatedUser.merchantData.timings.customDaysFlag : false,
                openingTime: defaultTiming,
                daysTiming: dayTiming
            };

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Vendor update successfully.',
                data: {
                    isUpdated: true,
                    timings: myTimings
                }
            });
        } else {
            throw { msgCode: 10039 };
        }
    }).catch(err => {
        throw { msgCode: err.msgCode || 10039 };
    });
};

let sendSuccessEmail = async(req, res, next) => {
    try {
        let userEmail = _.trim(req.body.email) || req.user.email,
            userType = _.trim(req.body.userType),
            name = _.startCase(_.trim(req.body.name)) || '',
            vars = {
                userType: userType,
                name: name
            },
            text = 'Welcome Email';
        await globalLib.sendEmail(userEmail, text, vars, 'user_welcome');
        return next();
    } catch (err) {
        winston.error(err);
        console.log(err);
        // return next({ msgCode: 20051 });
        return next();
    }
};

let getStripeAccountStatus = async(req, res, next) => {
    try {
        let stripeConnectedAccountData = await stripeConnectedAccounts.findOne({ accountId: req.user._id }).lean();
        if (stripeConnectedAccountData && stripeConnectedAccountData.connectedAccountId) {
            let account = await stripe.accounts.retrieve(stripeConnectedAccountData.connectedAccountId);

            if (!account) {
                await accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'merchantData.isAccountCompleted': false } });
                return next({ msgCode: 10042 });
            }
            let isAccountRestricted = account.charges_enabled === true && account.payouts_enabled === true ? true : false;
            await accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'merchantData.isAccountCompleted': isAccountRestricted } });
        } else {
            await accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'merchantData.isAccountCompleted': false } });
        }
        return next();
    } catch (err) {
        return next({ msgCode: 10042 });
    }
};

module.exports = {
    getSignUpData,
    addMailChimpContact,
    uploadMerchantImage,
    signUp,
    loginSuccessResponse,
    forgetPassword,
    resetPassword,
    getProfile,
    updateProfile,
    changePassword,
    registerForPushNotification,
    getStatement,
    getMerchantTimings,
    updateMerchantTimings,
    sendSuccessEmail,
    getStripeAccountStatus
};