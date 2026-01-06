/*
 Programmer: Muhammad Waqar
 Date: May 13, 2018.
 This controller will be used for helper functions
 */

const randomize = require('randomatic'),
    mongoose = require('mongoose'),
    moment = require('moment'),
    accounts = mongoose.model('accounts'),
    settings = mongoose.model('settings'),
    tempAccounts = mongoose.model('tempAccounts'),
    merchantTypes = mongoose.model('merchantTypes'),
    _ = require('lodash'),
    commonLib = require('../../../globals/global.library'),
    logController = require('../../../logger/controller/logging.controller');


let generateVerificationCode = (codeLength, expiryMinutes) => {
    let verificationCode = randomize('0', config.confirmationCodeLength),
        verificationCodeExpiryTime = moment().add(expiryMinutes, 'minutes').unix();
    return {
        code: verificationCode,
        expiryTime: verificationCodeExpiryTime
    };
};

let queryUser = (queryObject, projectObject) => {
    return accounts.findOne(queryObject, projectObject).then(userFound => {
        return userFound;
    }).catch(err => {
        return;
    });
};

let queryTempUser = (queryObject, projectObject) => {
    return tempAccounts.findOne(queryObject, projectObject).then(userFound => {
        return userFound;
    }).catch(err => {
        return;
    });
};

let findAndUpdateaccounts = (queryObject, updatedObj, newDoc) => {
    return accounts.findOneAndUpdate(queryObject, { $set: updatedObj }, newDoc).then(updatedUser => {
        return updatedUser;
    }).catch(err => {
        return;
    });
};

let queryTempAndUser = (tempQueryObject, queryObject, tempProjectObject, projectObject) => {
    return tempAccounts.findOne(tempQueryObject, tempProjectObject).then(tempUserFound => {
        if (tempUserFound) {
            return tempUserFound;
        } else {
            return accounts.findOne(queryObject, projectObject).then(userFound => {
                if (userFound) {
                    return userFound;
                } else {
                    return;
                }
            }).catch(err => {
                throw err;
            });
        }
    }).catch(err => {
        return;
    });
};

let isValidServiceIds = (req, res, next) => {
    let serviceIds = req.body.serviceIds;
    return services.find({ _id: serviceIds }).then(servicesFound => {
        if (servicesFound.length === serviceIds.length) {
            return next();
        } else {
            return next({ msgCode: 5083 });
        }
    }).catch(err => {
        return next({ msgCode: 5075 });
    });
};

let isValidSubServiceIds = (req, res, next) => {
    let serviceIds = req.body.serviceIds,
        subServiceIds = req.body.subServiceIds;

    return subServices.find({ _id: subServiceIds }).then(subServicesFound => {
        if (subServicesFound.length === subServiceIds.length) {
            let count = 0;
            subServicesFound.forEach(subService => {
                let respectiveService = serviceIds.find(serviceId => {
                    return serviceId == subService.serviceId;
                });
                if (respectiveService) {
                    count++;
                }
            });
            if (count !== subServicesFound.length) {
                return next({ msgCode: 5087 });
            }
            count = 0;
            serviceIds.forEach(serviceId => {
                let subServiceFound = subServicesFound.find(respectiveSubService => {
                    return respectiveSubService.serviceId == serviceId;
                });
                if (subServiceFound) {
                    count++;
                }
            });
            if (count !== serviceIds.length) {
                return next({ msgCode: 5088 });
            }

            return next();
        } else {
            return next({ msgCode: 5086 });
        }
    }).catch(err => {
        return next({ msgCode: 5076 });
    });
};

let validateLicenseImage = (req, res, next) => {
    return queryUser({ _id: req.user._id }, {}).then(userFound => {
        if (!userFound) {
            return next({ msgCode: 5117 });
        }
        let userArr = userFound.spData.licenseImages.map(({ documentType }) => documentType),
            paramsArr = req.body.licenseImages.map(({ documentType }) => documentType),
            flag = '';
        paramsArr.forEach(licenseImageType => {
            flag = userArr.find(type => type === licenseImageType);
            if (flag) {
                throw ({ msgCode: 5116 });
            }
        });

        req.licenseImagesArr = userFound.spData.licenseImages.concat(req.body.licenseImages);
        return next();
    }).catch(err => {
        if (err.msgCode) {
            return next(err);
        } else {
            return next({ msgCode: 5117 });
        }
    });
};

let checkArrayElementNotDulicate = (array) => {
    if (array && array.length > 1) {
        let values = _.filter(array, (value, index, iteratee) => {
            return _.includes(iteratee, value, index + 1);
        });

        if (values.length) return false;
        else return true;
    } else {
        return true;
    }
};

let isPhoneNumberAlreadyExists = (email, phoneNumber, userType, cb) => {
    return accounts.findOne({ $or: [{ 'userData.phoneNumber': phoneNumber }, { 'spData.phoneNumber': phoneNumber }] })
        .then(phoneUserFound => {
            if (phoneUserFound && email !== phoneUserFound.email)
                return cb({ msgCode: 20026 });

            return cb();
        }).catch(err => {
            logController.createLog('error', 'high', err, userType, '', {}, '');
            return cb({ msgCode: 20027 });
        });
};

let isTempAccountExists = (filter, projectObject, userType, cb) => {
    return tempAccounts.findOne(filter, projectObject).then(tempUserFound => {
        return cb(null, tempUserFound);
    }).catch(err => {
        logController.createLog('error', 'high', err, userType, '', {}, '');
        return cb({ msgCode: 20028 });
    });
};

let resendSignupVerificationCode = (email, phoneNumber, userType, confirmationCode, confirmationCodeExpirationTime, cb) => {
    return isPhoneNumberAlreadyExists(email, phoneNumber, userType, err => {
        if (err) {
            return cb(err);
        }

        return isTempAccountExists({ phoneNumber: phoneNumber, userType: userType }, {}, userType, (err, tempAccount) => {
            if (err) {
                return cb(err);
            }
            if (!tempAccount) {
                return cb({ msgCode: 20029 });
            }

            let updatedObj = {
                confirmationCode: confirmationCode,
                confirmationCodeExpirationTime: confirmationCodeExpirationTime
            };

            return tempAccounts.findOneAndUpdate({
                    phoneNumber: phoneNumber,
                    userType: userType
                }, { $set: updatedObj }, { new: true })
                .then(updatedUser => {
                    if (updatedUser) {
                        let accountName = updatedUser.firstName + ' ' + updatedUser.lastName;

                        return cb(null, { accountName: accountName, email: updatedUser.email });
                    } else {
                        return cb({ msgCode: 20027 });
                    }
                }).catch(err => {
                    logController.createLog('error', 'high', err, userType, '', {}, '');
                    return cb({ msgCode: 20027 });
                });
        });
    });
};

let isAccountExists = (filter, projectObject, cb) => {
    return accounts.findOne(filter, projectObject).then(userFound => {
        return cb(null, userFound);
    }).catch(err => {
        logController.createLog('error', 'high', 'Error in searching account.', '', '', { err }, '');
        return cb({ msgCode: 20028 });
    });
};

let sendPasswordResetCode = (phoneNumber, userType, confirmationCode, confirmationCodeExpirationTime, cb) => {
    let userTypeField = userType === 'user' ? 'isUser' : userType === 'sp' ? 'isSP' : '',
        phoneNumberField = userType === 'user' ? 'userData.phoneNumber' : userType === 'sp' ? 'spData.phoneNumber' : '';

    if (userTypeField === '' || phoneNumberField === '') {
        return cb({ msgCode: 20011 });
    }
    return isAccountExists({
        [userTypeField]: true,
        [phoneNumberField]: phoneNumber
    }, {}, (err, account) => {
        if (err) {
            return cb(err);
        }
        if (!account) {
            return cb({ msgCode: 20029 });
        }

        let resetPassCodeField = userType === 'user' ? 'userData.resetPassCode' : 'spData.resetPassCode',
            resetPassCodeExpirationTimeField = userType === 'user' ? 'userData.resetPassCodeExpirationTime' : 'spData.resetPassCodeExpirationTime',

            forgetPassObject = {
                [resetPassCodeField]: confirmationCode,
                [resetPassCodeExpirationTimeField]: confirmationCodeExpirationTime
            };

        return accounts.findOneAndUpdate({ _id: account._id }, { $set: forgetPassObject }, { new: true }).then(updatedUser => {
            if (updatedUser) {
                let accountName = userType === 'user' ? updatedUser.userData.firstName + ' ' + updatedUser.userData.lastName : updatedUser.spData.firstName + ' ' + updatedUser.spData.lastName;
                return cb(null, { accountName: accountName, email: updatedUser.email });
            } else {
                return cb({ msgCode: 20030 });
            }
        }).catch(err => {
            logController.createLog('error', 'high', err, userType, '', {}, '');
            return cb({ msgCode: 20030 });
        });
    });
};

let enForceSingleSession = (req, res, next) => {
    let userType = req.body.userType;
    return queryUser({ _id: req.user._id }).then(acct => {
        if (!acct) {
            return next({ msgCode: 20024 });
        }
        if (userType === 'user' && !acct.isUser) {
            return next({ msgCode: 20023 });
        }
        if (userType === 'sp' && !acct.isSP) {
            return next({ msgCode: 20023 });
        }

        let sessionId = userType === 'user' ? acct.userData ? acct.userData.sessionId : '' : userType === 'sp' ? acct.spData ? acct.spData.sessionId : '' : '';
        if (sessionId !== req.sessionID) {

            delete req.session[sessionId];
            req.sessionStore.destroy(sessionId, err => {
                if (err) {
                    return next({ msgCode: 20024 });
                }
                let updatedObj = {};
                if (userType === 'user') {
                    updatedObj = { 'userData.sessionId': req.sessionID };
                } else {
                    updatedObj = { 'spData.sessionId': req.sessionID };
                }

                findAndUpdateaccounts({ _id: req.user._id }, updatedObj, { new: true }).then(updatedUser => {
                    if (!updatedUser) {
                        return next({ msgCode: 20024 });
                    }
                    return next();
                });
            });
        } else {
            return next();
        }
    });
};

let isAllowedToChangePassword = (req, res, next) => {
    let userType = req.user.userType,
        currentPassword = req.body.currentPassword,
        userTypeField = (userType === 'user') ? 'isUser' : 'isSP';

    return isAccountExists({ _id: req.user._id, [userTypeField]: true }, {}, (err, account) => {
        if (err) {
            return next(err);
        }
        if (!account) {
            return next({ msgCode: 20032 });
        }

        account.comparePassword(currentPassword, userType, (err, isMatch) => {
            if (err) {
                return next({ msgCode: 20032 });
            }
            if (!isMatch) {
                return next({ msgCode: 20035 });
            }
            return next();
        });
    });
};


let isAddressExists = (req, res, next) => {
    let addressId = req.body.addressId;
    return isAccountExists({ _id: req.user._id, isUser: true }, { 'userData.addresses': 1 }, (err, account) => {
        if (err) {
            return next(err);
        }
        if (!account) {
            return next({ msgCode: 30014 });
        }
        if (account.userData.addresses) {
            if (account.userData.addresses.length) {
                let addressFound = account.userData.addresses.find(address => {
                    return address._id.toString() === addressId.toString();
                });
                if (addressFound) {
                    return next();
                } else {
                    return next({ msgCode: 30007 });
                }
            } else {
                return next({ msgCode: 30007 });
            }
        } else {
            return next({ msgCode: 30007 });
        }
    });
};

let isAllowedToAddPassword = (req, res, next) => {
    let userType = req.body.userType,
        email = req.body.email;


    return isAccountExists({ 'userData.facebookId': req.body.facebookId }, {}, (err, account) => {
        if (err) {
            return next(err);
        }
        if (!account) {
            return next({ msgCode: 30015 });
        }
        if (!account.userData) {
            return next({ msgCode: 30016 });
        }
        if (!account.userData.facebookPasswordUpdate) {
            return next({ msgCode: 30013 });
        }
        if (account.userData.facebookEmailUpdate) {
            if (email && email !== '') {
                return isAccountExists({ email: email }, {}, (err, isEmailExists) => {
                    if (err) {
                        return next(err);
                    }
                    if (isEmailExists) {
                        return next({ msgCode: 20016 });
                    }
                    return next();
                });
            } else {
                return next({ msgCode: 20006 });
            }
        } else {
            return next();
        }
    }).catch(err => {
        return next({ msgCode: 30016 });
    });
};

let isValidMerchantTypeId = (req, res, next) => {
    return merchantTypes.findOne({ _id: req.body.merchantTypeId }).then(merchantType => {
        if (!merchantType) {
            return next({ msgCode: 30020 });
        }
        return next();
    });
};


let isValidMerchantId = (req, res, next) => {
    let merchantId = req.params.merchantId;

    return isAccountExists({ _id: merchantId }, { isMerchant: 1, merchantData: 1 }, (err, account) => {
        if (err) {
            return next(err);
        }
        if (!account || !account.isMerchant) {
            return next({ msgCode: 30022 });
        }

        req.merchantDetails = account;
        return next();

    });
};
//not used anymore
let fetchMerchantsList = async(searchMerchantName, lat, long, cityId, merchantTypeId, nearMerchentIds, offset, limit, cb) => {

    let settingsObj = await settings.findOne({});

    let filter = {
            _id: {
                $nin: nearMerchentIds
            },
            isMerchant: true,
            'merchantData.isAdminVerified': true,
            'merchantData.isAccountCompleted': true,
            'merchantData.isBlocked': false,
            'merchantData.currentLocation': {
                $near: {
                    $geometry: { type: 'Point', coordinates: [long, lat] },
                    $minDistance: 0,
                    $maxDistance: settingsObj.nearByRadiusInKm * 1000
                }
            },
            'merchantData.merchantTypeId': merchantTypeId,
            'merchantData.productsLinked': { $gt: 0 },
            // 'merchantData.isConnectedAccountExists': true,
            'merchantData.name': {
                $regex: searchMerchantName,
                $options: 'i'
            },
            $and: [{ 'merchantData.currentLocation.coordinates.0': { $ne: 0 } }, { 'merchantData.currentLocation.coordinates.1': { $ne: 0 } }]
        },
        merchantsCount = 0;

    if (lat > 0 && long > 0) {
        let nearByRadiusInKm = 10;

        if (settingsObj.nearByRadiusInKm) {
            nearByRadiusInKm = parseFloat(settingsObj.nearByRadiusInKm);
        }
        Object.assign(filter, {
            'merchantData.currentLocation': {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [long, lat]
                    },
                    $minDistance: 0,
                    $maxDistance: nearByRadiusInKm * 1000
                }
            }
        });
    }

    let totalMerchants = await accounts.count(filter);
    merchantsCount = totalMerchants;

    promise.then(() => {
        return accounts.count(filter);
    }).then(totalMerchants => {
        merchantsCount = totalMerchants;
        return accounts.find(filter, {
            'merchantData.name': 1,
            'merchantData.avgRating': 1,
            'merchantData.reviewsCount': 1,
            'merchantData.image': 1,
            'merchantData.currentLocation': 1,
            'merchantData.merchantTypeId': 1,
            'merchantData.isMerchantClosed': 1,
            'merchantData.isAllowPreOrder': 1,
            'merchantData.tagLine': 1,
            'merchantData.timings': 1
        }).skip(offset).limit(limit).lean();
    }).then(merchantsFound => {
        merchantsFound.forEach(merchant => {
            let merchantCoordinates = merchant.merchantData.currentLocation.coordinates,
                distance = commonLib.findDistanceLatLng(lat, long, merchantCoordinates[1], merchantCoordinates[0]);
            // distance = (distance / 1609) * 1.3;
            distance = distance / 1000;

            let checkMerchantClose = getMerchantTime(merchant);

            console.log('checkMerchantClose', checkMerchantClose);
            console.log('merchant', merchant.merchantData.name);
            console.log(merchant.merchantData['isMerchantClosed']);
            console.log('****************');


            merchant.distance = parseFloat(distance.toFixed(2));
            merchant.name = merchant.merchantData.name;
            merchant.reviewsCount = merchant.merchantData.reviewsCount || 0;
            merchant.avgRating = merchant.merchantData.avgRating || 5;
            merchant.image = merchant.merchantData.image;
            merchant.merchantTypeId = merchant.merchantData.merchantTypeId;
            merchant.badgeType = (merchant && merchant.merchantData && merchant.merchantData['isMerchantClosed'] === true) ? 2 : (merchant && merchant.merchantData && merchant.merchantData.isAllowPreOrder === true && checkMerchantClose) ? 1 : (checkMerchantClose ? 2 : 3);
            merchant.tagLine = merchant.merchantData.tagLine || "";
            console.log(merchant.badgeType);
            delete merchant.merchantData;
        });

        merchantsFound = _.sortBy(merchantsFound, 'distance');

        return cb(null, {
            merchantsCount,
            merchantsFound
        });
    }).catch(err => {
        console.log(err);
        return cb({ msgCode: 30021 });
    });
};

function getMerchantTime(merchant) {
    let weekDay = moment().isoWeekday(),
        timeZone = 'Europe/London';

    switch (weekDay) {
        case 1:
            weekDay = 'Monday';
            break;
        case 2:
            weekDay = 'Tuesday';
            break;
        case 3:
            weekDay = 'Wednesday';
            break;
        case 4:
            weekDay = 'Thursday';
            break;
        case 5:
            weekDay = 'Friday';
            break;
        case 6:
            weekDay = 'Saturday';
            break;
        case 7:
            weekDay = 'Sunday';
            break;
    }

    let endTime = {
            hour: (merchant.merchantData && merchant.merchantData.endHours) ? merchant.merchantData.endHours : "00",
            minutes: (merchant.merchantData && merchant.merchantData.endHours) ? merchant.merchantData.endMinutes : "00",
        },
        startTime = {
            hour: (merchant.merchantData && merchant.merchantData.startHours) ? merchant.merchantData.startHours : "00",
            minutes: (merchant.merchantData && merchant.merchantData.startMinutes) ? merchant.merchantData.startMinutes : "00",
        },
        weekDayName = '',
        isMerchantClose = false;
    if (merchant.merchantData && merchant.merchantData.timings) {
        let timings = merchant.merchantData.timings;
        if (timings.customDaysFlag) {
            if (timings.daysTiming) {
                let dayTimings = timings.daysTiming;
                let weekTime = _.find(dayTimings, (dayTime) => {
                    return (dayTime.day === weekDay && dayTime.enabled === true);
                });
                if (weekTime) {
                    endTime.hour = (weekTime.timings && weekTime.timings.closingHour) ? weekTime.timings.closingHour : "00";
                    endTime.minutes = (weekTime.timings && weekTime.timings.closingMin) ? weekTime.timings.closingMin : "00";

                    startTime.hour = (weekTime.timings && weekTime.timings.openingHour) ? weekTime.timings.openingHour : "00";
                    startTime.minutes = (weekTime.timings && weekTime.timings.openingMin) ? weekTime.timings.openingMin : "00";
                    let currentDate = moment.utc().tz(timeZone);

                    if (moment.utc({
                            hour: endTime.hour,
                            minutes: endTime.minutes
                        }).tz(timeZone).unix() < moment.utc({
                            hour: currentDate.hours(),
                            minutes: currentDate.minutes()
                        }).tz(timeZone).unix()) {
                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                return (dayTime.enabled === true);
                            }),
                            weekDayIndex = 0;
                        for (let i = 0; i < weekdaysArray.length; i++) {
                            if (weekdaysArray[i].day === weekDay) {
                                weekDayName = weekdaysArray[i + 1] && weekdaysArray[i + 1].day ? weekdaysArray[i + 1].day + ' ' + moment({
                                    hour: startTime.hour,
                                    minutes: startTime.minutes
                                }).format('hh:mm a') || 'N/A' : 'N/A';
                                break;
                            }
                        }
                        if (_.trim(weekDayName) === 'N/A') {
                            weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                        }
                        if (_.trim(weekDayName) === '') {
                            for (let i = 0; i < dayTimings.length; i++) {
                                if (dayTimings[i].day === weekDay) {
                                    weekDayIndex = i;
                                    break;
                                }
                            }
                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                if (dayTimings[i].enabled === true) {
                                    weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes
                                    }).format('hh:mm a') || 'N/A' : 'N/A';
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === '') {
                            weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                        }

                        isMerchantClose = true;
                    } else if (moment.utc({
                            hour: startTime.hour,
                            minutes: startTime.minutes
                        }).tz(timeZone).unix() > moment.utc({
                            hour: currentDate.hours(),
                            minutes: currentDate.minutes()
                        }).tz(timeZone).unix()) {
                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                return (dayTime.enabled === true);
                            }),
                            weekDayIndex = 0,
                            getCurrentDay = moment().isoWeekday(),
                            days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
                        for (let i = 0; i < weekdaysArray.length; i++) {
                            if (weekdaysArray[i].day === weekDay) {
                                if (days[getCurrentDay - 1] === weekDay) {
                                    weekDayName = 'Today' + ' ' + moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes
                                    }).format('hh:mm a');
                                    break;
                                } else {
                                    weekDayName = weekdaysArray[i] && weekdaysArray[i].day ? weekdaysArray[i].day + ' ' + moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes
                                    }).format('hh:mm a') || 'N/A' : 'N/A';
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === 'N/A') {
                            // if (days[getCurrentDay - 1] === weekDay) {
                            //     weekDayName = 'Today' + ' ' + moment({ hour: startTime.hour, minutes: startTime.minutes }).format('hh:mm a');
                            //     // break;
                            // } else {
                            weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                            // break;
                            // }
                        }

                        if (_.trim(weekDayName) === '') {
                            for (let i = 0; i < dayTimings.length; i++) {
                                if (dayTimings[i].day === weekDay) {
                                    weekDayIndex = i;
                                    break;
                                }
                            }
                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                if (dayTimings[i].enabled === true) {
                                    weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes
                                    }).format('hh:mm a') || 'N/A' : 'N/A';
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === '') {
                            weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                        }

                        isMerchantClose = true;

                    }
                } else {
                    let dayTimings = timings.daysTiming,
                        weekDayIndex = 0;
                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                        return (dayTime.enabled === true);
                    });
                    for (let i = 0; i < weekdaysArray.length; i++) {
                        if (weekdaysArray[i].day === weekDay) {
                            weekDayName = weekdaysArray[i + 1] && weekdaysArray[i + 1].day ? weekdaysArray[i + 1].day + ' ' + moment({
                                hour: weekdaysArray[i + 1].timings.openingHour,
                                minutes: weekdaysArray[i + 1].timings.openingMin
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                            break;
                        }
                    }
                    if (_.trim(weekDayName) === 'N/A') {
                        weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                            hour: weekdaysArray[0].timings.openingHour,
                            minutes: weekdaysArray[0].timings.openingMin
                        }).format('hh:mm a') || 'N/A' : 'N/A';
                    }
                    if (_.trim(weekDayName) === '') {
                        for (let i = 0; i < dayTimings.length; i++) {
                            if (dayTimings[i].day === weekDay) {
                                weekDayIndex = i;
                                break;
                            }
                        }
                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                            if (dayTimings[i].enabled === true) {
                                weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                    hour: dayTimings[i].timings.openingHour,
                                    minutes: dayTimings[i].timings.openingMin
                                }).format('hh:mm a') || 'N/A' : 'N/A';
                                break;
                            }
                        }
                    }
                    if (_.trim(weekDayName) === '') {
                        weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                            hour: weekdaysArray[0].timings.openingHour,
                            minutes: weekdaysArray[0].timings.openingMin
                        }).format('hh:mm a') || 'N/A' : 'N/A';
                    }
                    isMerchantClose = true;
                }
            }
        } else {
            endTime.hour = (timings.defaultTimings && timings.defaultTimings.closingHour) ? timings.defaultTimings.closingHour : "00";
            endTime.minutes = (timings.defaultTimings && timings.defaultTimings.closingMin) ? timings.defaultTimings.closingMin : "00";

            startTime.hour = (timings.defaultTimings && timings.defaultTimings.openingHour) ? timings.defaultTimings.openingHour : "00";
            startTime.minutes = (timings.defaultTimings && timings.defaultTimings.openingMin) ? timings.defaultTimings.openingMin : "00";

            let currentDate = moment.utc().tz(timeZone),
                weekDayIndex = 0,
                dayTimings = timings.daysTiming;


            if (moment.utc({
                    hour: endTime.hour,
                    minutes: endTime.minutes
                }).tz(timeZone).unix() < moment.utc({
                    hour: currentDate.hours(),
                    minutes: currentDate.minutes()
                }).tz(timeZone).unix()) {
                let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                    return (dayTime.enabled === true);
                });
                for (let i = 0; i < weekdaysArray.length; i++) {
                    if (weekdaysArray[i].day === weekDay) {
                        weekDayName = weekdaysArray[i + 1] && weekdaysArray[i + 1].day ? weekdaysArray[i + 1].day + ' ' + moment({
                            hour: startTime.hour,
                            minutes: startTime.minutes
                        }).format('hh:mm a') || 'N/A' : 'N/A';
                        break;
                    }
                }
                if (_.trim(weekDayName) === 'N/A') {
                    weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                        hour: startTime.hour,
                        minutes: startTime.minutes
                    }).format('hh:mm a') || 'N/A' : 'N/A';
                }
                if (_.trim(weekDayName) === '') {
                    for (let i = 0; i < dayTimings.length; i++) {
                        if (dayTimings[i].day === weekDay) {
                            weekDayIndex = i;
                            break;
                        }
                    }
                    for (let i = weekDayIndex; i < dayTimings.length; i++) {
                        if (dayTimings[i].enabled === true) {
                            weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                            break;
                        }
                    }
                }
                if (_.trim(weekDayName) === '') {
                    weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                        hour: startTime.hour,
                        minutes: startTime.minutes
                    }).format('hh:mm a') || 'N/A' : 'N/A';
                }

                isMerchantClose = true;
            } else if (moment.utc({
                    hour: startTime.hour,
                    minutes: startTime.minutes
                }).tz(timeZone).unix() > moment.utc({
                    hour: currentDate.hours(),
                    minutes: currentDate.minutes()
                }).tz(timeZone).unix()) {

                let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                        return (dayTime.enabled === true);
                    }),
                    weekDayIndex = 0,
                    getCurrentDay = moment().isoWeekday(),
                    days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
                for (let i = 0; i < weekdaysArray.length; i++) {
                    if (weekdaysArray[i].day === weekDay) {
                        if (days[getCurrentDay - 1] === weekDay && weekdaysArray[i].enabled === true) {
                            weekDayName = 'Today' + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a');
                            break;
                        } else {
                            weekDayName = weekdaysArray[i] && weekdaysArray[i].day ? weekdaysArray[i].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                            break;
                        }
                    }
                }
                if (_.trim(weekDayName) === 'N/A') {
                    weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                        hour: startTime.hour,
                        minutes: startTime.minutes
                    }).format('hh:mm a') || 'N/A' : 'N/A';
                }

                if (_.trim(weekDayName) === '') {
                    for (let i = 0; i < dayTimings.length; i++) {
                        if (dayTimings[i].day === weekDay) {
                            weekDayIndex = i;
                            break;
                        }
                    }
                    for (let i = weekDayIndex; i < dayTimings.length; i++) {
                        if (dayTimings[i].enabled === true) {
                            weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                hour: startTime.hour,
                                minutes: startTime.minutes
                            }).format('hh:mm a') || 'N/A' : 'N/A';
                            break;
                        }
                    }
                }
                if (_.trim(weekDayName) === '') {
                    weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                        hour: startTime.hour,
                        minutes: startTime.minutes
                    }).format('hh:mm a') || 'N/A' : 'N/A';
                }

                isMerchantClose = true;
            } else if (moment.utc({
                    hour: startTime.hour,
                    minutes: startTime.minutes
                }).tz(timeZone).unix() < moment.utc({
                    hour: currentDate.hours(),
                    minutes: currentDate.minutes()
                }).tz(timeZone).unix() && moment.utc({
                    hour: endTime.hour,
                    minutes: endTime.minutes
                }).tz(timeZone).unix() > moment.utc({
                    hour: currentDate.hours(),
                    minutes: currentDate.minutes()
                }).tz(timeZone).unix()) {

                let checkToday = _.find(dayTimings, (dayTime) => {
                    return (dayTime.enabled === true && weekDay && dayTime.day == weekDay);
                });

                if (!checkToday) {
                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                            return (dayTime.enabled === true);
                        }),
                        weekDayIndex = 0,
                        getCurrentDay = moment().isoWeekday(),
                        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
                    for (let i = 0; i < weekdaysArray.length; i++) {
                        if (weekdaysArray[i].day === weekDay) {
                            if (days[getCurrentDay - 1] === weekDay && weekdaysArray[i].enabled === true) {
                                weekDayName = 'Today' + ' ' + moment({
                                    hour: startTime.hour,
                                    minutes: startTime.minutes
                                }).format('hh:mm a');
                                break;
                            } else {
                                weekDayName = weekdaysArray[i] && weekdaysArray[i].day ? weekdaysArray[i].day + ' ' + moment({
                                    hour: startTime.hour,
                                    minutes: startTime.minutes
                                }).format('hh:mm a') || 'N/A' : 'N/A';
                                break;
                            }
                        }
                    }
                    if (_.trim(weekDayName) === 'N/A') {
                        weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                            hour: startTime.hour,
                            minutes: startTime.minutes
                        }).format('hh:mm a') || 'N/A' : 'N/A';
                    }

                    if (_.trim(weekDayName) === '') {
                        for (let i = 0; i < dayTimings.length; i++) {
                            if (dayTimings[i].day === weekDay) {
                                weekDayIndex = i;
                                break;
                            }
                        }
                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                            if (dayTimings[i].enabled === true) {
                                weekDayName = dayTimings[i] && dayTimings[i].day ? dayTimings[i].day + ' ' + moment({
                                    hour: startTime.hour,
                                    minutes: startTime.minutes
                                }).format('hh:mm a') || 'N/A' : 'N/A';
                                break;
                            }
                        }
                    }
                    if (_.trim(weekDayName) === '') {
                        weekDayName = weekdaysArray[0] && weekdaysArray[0].day ? weekdaysArray[0].day + ' ' + moment({
                            hour: startTime.hour,
                            minutes: startTime.minutes
                        }).format('hh:mm a') || 'N/A' : 'N/A';
                    }

                    isMerchantClose = true;
                }
            }
        }
    }

    return isMerchantClose;
}

let fetchMerchantsListing = async(searchMerchantName, lat, long, cityId, nearMerchentIds, offset, limit, type = 0) => {

    try {
        let settingsObj = await settings.findOne({});

        let nearObj = {
            $geometry: { type: 'Point', coordinates: [long, lat] },
            $minDistance: 0,
            $maxDistance: settingsObj.nearByRadiusInKm * 1000
        };

        if (type === 1) {
            nearObj = {
                $geometry: { type: 'Point', coordinates: [long, lat] }
            }
        }

        let filter = {
                _id: {
                    $nin: nearMerchentIds
                },
                isMerchant: true,
                'merchantData.isAdminVerified': true,
                // 'merchantData.isAccountCompleted': true,
                'merchantData.isBlocked': false,
                // 'merchantData.currentLocation': {
                //     $near: nearObj
                // },
                // 'merchantData.merchantTypeId': { $in: merchantTypeId },


                'merchantData.productsLinked': { $gt: 0 },


                // 'merchantData.isConnectedAccountExists': true,


                'merchantData.name': {
                    $regex: searchMerchantName,
                    $options: 'i'
                },
                $and: [{ 'merchantData.currentLocation.coordinates.0': { $ne: 0 } }, { 'merchantData.currentLocation.coordinates.1': { $ne: 0 } }]
            },
            merchantsCount = 0;

        if (lat > 0 && long > 0) {
            let nearByRadiusInKm = 10;

            if (settingsObj.nearByRadiusInKm) {
                nearByRadiusInKm = parseFloat(settingsObj.nearByRadiusInKm);
            }
            Object.assign(filter, {
                'merchantData.currentLocation': {
                    $near: nearObj
                }
            });
        }

        let totalMerchants = await accounts.count(filter);

        merchantsCount = totalMerchants;

        let merchantsFound = await accounts.find(filter, {
            'merchantData.name': 1,
            'merchantData.avgRating': 1,
            'merchantData.reviewsCount': 1,
            'merchantData.image': 1,
            'merchantData.currentLocation': 1,
            'merchantData.merchantTypeId': 1,
            'merchantData.isMerchantClosed': 1,
            'merchantData.isAllowPreOrder': 1,
            'merchantData.tagLine': 1,
            'merchantData.timings': 1,
            'merchantData.alias': 1,
            'merchantData.logoImage': 1
        }).skip(offset).limit(limit).lean();

        merchantsFound.forEach(merchant => {
            let merchantCoordinates = merchant.merchantData.currentLocation.coordinates,
                distance = commonLib.findDistanceLatLng(lat, long, merchantCoordinates[1], merchantCoordinates[0]);
            // distance = distance / 1609;
            distance = distance / 1000;


            let checkMerchantClose = getMerchantTime(merchant);

            console.log('checkMerchantClose', checkMerchantClose);
            console.log('merchant', merchant.merchantData.name);
            console.log(merchant.merchantData['isMerchantClosed']);
            console.log('****************');


            merchant.latitude = merchant.merchantData.currentLocation.coordinates[1];
            merchant.longitude = merchant.merchantData.currentLocation.coordinates[0];
            merchant.distance = parseFloat(distance.toFixed(2));
            merchant.name = merchant.merchantData.name;
            merchant.reviewsCount = merchant.merchantData.reviewsCount || 0;
            merchant.avgRating = merchant.merchantData.avgRating || 5;
            merchant.image = merchant.merchantData.image;
            merchant.merchantTypeId = merchant.merchantData.merchantTypeId;
            merchant.alias = merchant.merchantData.alias;
            merchant.logoImage = merchant.merchantData.logoImage || '';
            merchant.badgeType = (merchant && merchant.merchantData && merchant.merchantData['isMerchantClosed'] === true) ? 2 : (merchant && merchant.merchantData && merchant.merchantData.isAllowPreOrder === true && checkMerchantClose) ? 1 : (checkMerchantClose ? 2 : 3);
            merchant.tagLine = merchant.merchantData.tagLine || "";
            delete merchant.merchantData;
        });

        merchantsFound = _.sortBy(merchantsFound, 'distance');

        return {
            merchantsCount,
            merchantsFound
        };
    } catch (err) {
        console.log(err);
        throw { msgCode: 5083 };
    }

};

module.exports = {
    queryUser,
    queryTempUser,
    generateVerificationCode,
    findAndUpdateaccounts,
    queryTempAndUser,
    isValidServiceIds,
    isValidSubServiceIds,
    isAllowedToChangePassword,
    validateLicenseImage,
    isAllowedToAddPassword,
    checkArrayElementNotDulicate,
    enForceSingleSession,
    resendSignupVerificationCode,
    isPhoneNumberAlreadyExists,
    sendPasswordResetCode,
    isAccountExists,
    isAddressExists,
    isValidMerchantTypeId,
    fetchMerchantsList,
    fetchMerchantsListing,
    isValidMerchantId
};