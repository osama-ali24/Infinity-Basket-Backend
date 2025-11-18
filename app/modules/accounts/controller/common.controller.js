/*
    Programmer: Muhammad Waqar
    Date: February 12, 2018.
    This controller will be used for both user and service provider accounts
*/

const _ = require('lodash'),
    moment = require('moment'),
    mongoose = require('mongoose'),
    winston = require('winston'),
    globalLib = require('../../globals/global.library'),
    accounts = mongoose.model('accounts'),
    tempAccounts = mongoose.model('tempAccounts'),
    vehicleTypes = mongoose.model('vehicleTypes'),
    settings = mongoose.model('settings'),
    countryCodes = mongoose.model('countryCodes'),


    multer = require('../../../../config/multer'),
    passport = require('../../../../config/passport'),
    pushNotification = require('../../../../config/notifications'),
    responseModule = require('../../../../config/response'),
    commonLib = require('../../globals/global.library'),
    userHelper = require('./helpers/user_accounts.helper'),
    client = require("@mailchimp/mailchimp_marketing"),
    logController = require('../../logger/controller/logging.controller');
client.setConfig({
    apiKey: config.mailChimp.api,
    server: config.mailChimp.server,
});

// NodeGeocoder = require('node-geocoder'),
//    options = {
//        provider: 'google',
//        // Optional depending on the providers
//        httpAdapter: 'https', // Default
//        apiKey: config.googleMapsAPI, // for Mapquest, OpenCage, Google Premier
//        formatter: null         // 'gpx', 'string', ...
//    },
//    geocoder = NodeGeocoder(options),
//    passport = require('passport'),
//    asyncLib = require('async'),
//    merchantTypes = mongoose.model('merchantTypes'),
//    cities = mongoose.model('cities');

/* ****************************************************** Sign up *****************************************************************/
let accountSignUpPersonalInfo = (req, res, next) => {
    const email = _.trim(req.body.email).toLowerCase(),
        firstName = _.trim(req.body.firstName),
        lastName = _.trim(req.body.lastName) || '',
        phoneNumber = req.body.phoneNumber,
        password = _.trim(req.body.password),
        phoneCode = req.body.phoneCode ? _.trim(req.body.phoneCode) : '',
        userType = req.body.userType,
        streetAddress = req.body.streetAddress,
        city = req.body.city,
        state = req.body.state,
        postalCode = req.body.postalCode || '',
        country = req.body.country,
        dob = parseFloat(req.body.dob) || 0,
        profileImage = _.trim(req.body.profileImage) || '';

    return accounts.findOne({
        email: email
    }).then(emailFound => {
        if (emailFound) {
            if (emailFound.isArchived === 0) {


                if ((emailFound.isUser && userType === 'user') || (emailFound.isSP && userType === 'sp') || (emailFound.isMerchant && userType === 'merchant')) {
                    throw {
                        msgCode: 20016
                    };
                }

                if ((emailFound.isMerchant && userType === 'sp')) {
                    throw {
                        msgCode: 20050
                    };
                }
            }
        }

        return accounts.findOne({
            $or: [{
                'userData.phoneNumber': phoneNumber
            }, {
                'spData.phoneNumber': phoneNumber
            }, {
                'merchantData.phoneNumber': phoneNumber
            }]
        });
    }).then(userFound => {
        if (userFound) {
            if (userFound.email !== email) {
                throw {
                    msgCode: 20026
                };
            }
        }

        let codeObject = userHelper.generateVerificationCode(config.confirmationCodeLength, config.confirmAcctCodeExpiryMinutes),
            tempUserCreateObject = {
                firstName: firstName,
                lastName: lastName,
                email: email,
                phoneNumberCode: phoneCode,
                phoneNumber: phoneNumber,
                password: password,
                confirmationCode: codeObject.code,
                confirmationCodeExpirationTime: codeObject.expiryTime,
                userType: userType,
                profileImage: profileImage,
                dob: dob
            };

        let addressObj = {
            streetAddress: streetAddress,
            city: city,
            state: state,
            country: country,
            postalCode: postalCode
        };
        tempUserCreateObject.address = addressObj;

        return tempAccounts.findOneAndUpdate({
            email: tempUserCreateObject.email,
            userType: userType
        }, {
            $set: tempUserCreateObject
        }, {
            upsert: true,
            new: true
        });
    }).then(tempUserCreated => {
        let vars = {
                name: tempUserCreated.firstName + ' ' + tempUserCreated.lastName,
                verificationCode: tempUserCreated.confirmationCode
            },
            phoneText = "Your OTP code for registration on Infinity Basket is " + tempUserCreated.confirmationCode + ". For any issues, contact us at 0518469501 or myinfinitybasket.com",
            subject = 'Infinity: Account Verification Code';

        commonLib.sendEmailAndSms(vars, phoneText, email, phoneNumber, subject, 'account_verification', err => {
            logController.createLog('error', 'high', 'There was some error in sending signup email', req.body.userType, '', {
                err
            }, req.clientIp);
        });

        // req.verificationCode = tempUserCreated.confirmationCode;

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Signup personal info step is completed successfully.',
            data: {
                verificationCode: tempUserCreated.confirmationCode || ''
            }
        });

        // return next();
    }).catch(err => {
        logController.createLog('error', 'high', 'There was some error in signup', req.body.userType, '', {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 20038
        });
    });
};

let addMailChimpContact = async (req, res, next) => {
    try {
        let listId = '',
            userType = _.trim(req.body.userType);
        if (userType === 'user') {
            listId = config.mailChimp.audiance.user;
        } else if (userType === 'sp') {
            listId = config.mailChimp.audiance.sp;
        }
        const subscribingUser = {
                firstName: _.startCase(_.trim(req.body.firstName)),
                lastName: _.startCase(_.trim(req.body.lastName)),
                email: _.trim(req.body.email).toLowerCase(),
                phone: _.trim(req.body.phoneNumber),
                bName: _.startCase(_.trim(req.body.firstName)) + _.startCase(_.trim(req.body.lastName)) + " Company",
                address: "23 Abbey Street Derby, DE23 3SJ United Kingdom"
            },
            response = await client.lists.addListMember(listId, {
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

        // if (response) {
        return next();
        // }

        // return next({ msgCode: 10041 });

    } catch (err) {
        winston.error(err);
        return next();
        // return next({ msgCode: 10041 });
    }
};

/** ******************************************** Confirm Verification Code ***************************************************/
let confirmVerificationCode = (req, res, next) => {
    const userEmail = _.trim(req.body.email).toLowerCase() || req.user.email,
        verificationCode = _.trim(req.body.verificationCode),
        userType = _.trim(req.body.userType),
        currentTime = moment().utc().unix();
    // Add check for already existing account

    return tempAccounts.findOne({
        email: userEmail,
        userType: userType
    }).then(tempAccountFound => {
        if (!tempAccountFound) {
            throw {
                msgCode: 20023
            };
        }

        if (tempAccountFound.confirmationCode !== verificationCode) {
            throw {
                msgCode: 20020
            };
        }
        if (tempAccountFound.confirmationCodeExpirationTime < currentTime) {
            throw {
                msgCode: 20021
            };
        }

        commonLib.saltPassword(tempAccountFound.password, (err, maskedPassword) => {
            if (err) {
                logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                throw {
                    msgCode: 20022
                };
            }
            if (maskedPassword) {
                let accountData = {};
                if (tempAccountFound.userType === 'user' && userType === 'user') {
                    accountData = {
                        isUser: true,
                        'userData.firstName': tempAccountFound.firstName,
                        'userData.lastName': tempAccountFound.lastName,
                        'userData.password': maskedPassword.password,
                        'userData.salt': maskedPassword.salt,
                        'userData.phoneNumber': tempAccountFound.phoneNumber,
                        'userData.phoneNumberCode': tempAccountFound.phoneNumberCode,
                        'userData.address': tempAccountFound.address,
                        'userData.profileImage': tempAccountFound.profileImage,
                        isArchived: 0
                    };

                } else if (tempAccountFound.userType === 'sp' && userType === 'sp') {
                    accountData = {
                        isSP: true,
                        'spData.firstName': tempAccountFound.firstName,
                        'spData.lastName': tempAccountFound.lastName,
                        'spData.password': maskedPassword.password,
                        'spData.salt': maskedPassword.salt,
                        'spData.phoneNumber': tempAccountFound.phoneNumber,
                        'userData.phoneNumberCode': tempAccountFound.phoneNumberCode,
                        'spData.address': tempAccountFound.address,
                        'spData.profileImage': tempAccountFound.profileImage,
                        'spData.dob': tempAccountFound.dob || '',
                        isArchived: 0
                    };
                } else {
                    throw {
                        msgCode: 20023
                    };
                }

                return accounts.findOneAndUpdate({
                        email: userEmail
                    }, {
                        $set: accountData
                    }, {
                        upsert: true,
                        new: true,
                        setDefaultsOnInsert: true
                    })
                    .then(accountCreated => {
                        if (accountCreated) {
                            req.accountCreated = accountCreated;
                            tempAccounts.remove({
                                email: tempAccountFound.email,
                                userType: userType
                            }).then(() => {
                                req.logIn(accountCreated, err => {
                                    if (err) {
                                        logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                                        throw {
                                            msgCode: 20022
                                        };
                                    }
                                    req.updatedUser = accountCreated;
                                    return next();
                                });
                            }).catch(err => {
                                logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                                throw {
                                    msgCode: 20022
                                };
                            });
                        } else {
                            logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                            throw {
                                msgCode: 20022
                            };
                        }
                    }).catch(err => {
                        logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                        throw {
                            msgCode: 20022
                        };
                    });
            } else {
                throw {
                    msgCode: 20022
                };
            }
        });
    }).catch(err => {
        return next({
            msgCode: err.msgCode || 20022
        });
    });
};

let registerForPushNotification = (req, res, next) => {

    if (req.body.deviceType && req.body.deviceToken) {
        let userType = req.body.userType;

        return pushNotification.generateEndPoint(req).then(endPoint => {
            if (!endPoint) {
                logController.createLog('error', 'high', 'Error occurred while generating the pushNotification endPoint', req.body.userType, '', {}, req.clientIp);
                return next({
                    msgCode: 20022
                });
            }
            let filter = {
                    _id: req.user._id
                },
                updatedObj = {};

            if (userType === 'user') {
                updatedObj = {
                    'userData.sessionId': req.sessionID,
                    'userData.deviceType': req.body.deviceType,
                    'userData.deviceToken': req.body.deviceToken,
                    'userData.snsToken': endPoint
                };

                req.user.userData.sessionId = req.sessionID;
            } else if (userType === 'sp') {
                updatedObj = {
                    'spData.sessionId': req.sessionID,
                    'spData.deviceType': req.body.deviceType,
                    'spData.deviceToken': req.body.deviceToken,
                    'spData.snsToken': endPoint
                };
                req.user.spData.sessionId = req.sessionID;
            } else {
                return next({
                    msgCode: 20022
                });
            }
            return accounts.findOneAndUpdate(filter, {
                $set: updatedObj
            }, {
                new: true
            }).then(updatedUser => {
                if (updatedUser) {
                    return next();
                } else {
                    // logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                    return next({
                        msgCode: 20022
                    });
                }
            }).catch(err => {
                logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                return next({
                    msgCode: 20022
                });
            });
        });
    } else {
        return next();
    }
};

let sendSuccessEmail = async (req, res, next) => {
    try {
        let userEmail = _.trim(req.body.email) || req.user.email,
            userType = _.trim(req.body.userType),
            name = _.startCase(_.trim(req.body.name)) || '',
            vars = {
                userType: userType,
                name: req.accountCreated.isSP === true ? req.accountCreated.spData.firstName + ' ' + req.accountCreated.spData.lastName : req.accountCreated.isUser === true ? req.accountCreated.userData.firstName + ' ' + req.accountCreated.userData.lastName : ''
            },
            text = 'Welcome Email';
        await globalLib.sendEmail(userEmail, text, vars, 'user_welcome');
        return next();
    } catch (err) {
        winston.error(err);
        // return next({ msgCode: 20051 });
        return next();
    }
};

let confirmVerificationCodeResponse = async (req, res, next) => {
    try {
        let responseObj = {};
        if (req.updatedUser) {
            responseObj = await commonLib.generateAccountResponse(req.updatedUser, req.body.userType);
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Verification Code is confirmed successfully.',
            data: responseObj
        });
    } catch (err) {
        winston.error(err);
    }
};


/** *************************************************** Login Account ****************************************************************/
let accountLogin = (req, res, next) => {
    let userType = req.body.userType;

    passport.authenticate(userType, (err, user, info) => {
        if (err) {
            if (err.msgCode) {
                return next(err);
            } else {
                logController.createLog('error', 'high', err, req.body.userType, '', {}, req.clientIp);
                return next({
                    msgCode: 20024
                });
            }
        }
        if (!user) {
            return next(info);
        }
        req.logIn(user, err => {
            if (err) {
                return next({
                    msgCode: 20024
                });
            }
            req.acct = user;
            next();
        });
    })(req, res, next);
};

let loginSuccessResponse = (req, res, next) => {
    logController.createLog('info', 'normal', req.user.email + ' has logged in successfully', req.body.userType, '', {}, req.clientIp);
    return responseModule.successResponse(res, {
        success: 1,
        message: 'Logged in successfully.',
        data: commonLib.generateAccountResponse(req.user, req.body.userType) || {}
    });
};

/* **************************************************** Logout Account ****************************************************************/
let logoutAccount = (req, res, next) => {
    let sessionId = req.sessionID,
        updatedObj = {};

    if (!req.user) {
        return next({
            msgCode: '0004'
        });
    }

    if (req.user.userData) {
        if (req.user.userData.sessionId === sessionId) {
            updatedObj = {
                'userData.sessionId': '',
                'userData.snsToken': ''
            };
        }
    }

    if (req.user.spData) {
        if (req.user.spData.sessionId === sessionId) {
            updatedObj = {
                'spData.sessionId': '',
                'spData.snsToken': ''
            };
        }
    }

    let filter = {
        _id: req.user._id
    };
    return accounts.findOneAndUpdate(filter, {
        $set: updatedObj
    }, {
        new: true
    }).then(() => {
        req.session.destroy(err => {
            req.logout();
            req.logOut();
        });

        return responseModule.successResponse(res, {
            success: 1,
            message: 'You have logout successfully.',
            data: {}
        });
    });
};

/** ******************** Send Verification Code (1: Resend signup code, 2: Send/Resend password reset code ) **************************/
let sendVerificationCode = (req, res, next) => {
    const email = _.trim(req.body.email),
        phoneNumber = _.trim(req.body.phoneNumber),
        // phoneNumberCode = req.body.phoneCode ? _.trim(req.body.phoneCode) : '',
        userType = _.trim(req.body.userType),
        actionType = parseInt(req.body.actionType), // 1: resend signup code, 2: send/resend password reset code
        codeObject = userHelper.generateVerificationCode(config.confirmationCodeLength, config.confirmAcctCodeExpiryMinutes),
        confirmationCode = codeObject.code,
        confirmationCodeExpirationTime = codeObject.expiryTime;

    let vars = {},
        phoneText = '',
        subject = '',
        emailTemplate = '',
        userEmail = '';

    let promise = new Promise((resolve, reject) => {
        if (actionType === 1) {
            // Resend Signup Code
            return userHelper.resendSignupVerificationCode(email, phoneNumber, userType, confirmationCode, confirmationCodeExpirationTime,
                (err, data) => {
                    if (err) {
                        return reject(err);
                    }
                    vars = {
                        name: data.accountName,
                        verificationCode: confirmationCode
                    };
                    phoneText = "Your OTP code for registration on Infinity Basket is " + confirmationCode + ". For any issues, contact us at 0518469501 or myinfinitybasket.com";
                    subject = 'Infinity: Account Verification Code';
                    emailTemplate = 'account_verification';
                    userEmail = data.email;
                    return resolve();
                });
        } else if (actionType === 2) {
            // Send/Resend Password Reset Code
            return userHelper.sendPasswordResetCode(phoneNumber, userType, confirmationCode, confirmationCodeExpirationTime,
                (err, data) => {
                    if (err) {
                        return reject(err);
                    }
                    vars = {
                        verificationCode: confirmationCode,
                        name: data.accountName
                    };
                    phoneText = "Your OTP code for password update on Infinity Basket is " + confirmationCode + ". For any issues,  contact us at 0518469501 or myinfinitybasket.com";
                    subject = 'Infinity: Password Reset Code';
                    emailTemplate = 'password_reset_code';
                    userEmail = data.email;
                    return resolve();
                });
        } else {
            return reject({
                msgCode: 20025
            });
        }
    });

    promise.then(() => {
        commonLib.sendEmailAndSms(vars, phoneText, userEmail, phoneNumber, subject, emailTemplate, err => {
            logController.createLog('error', 'high', 'There was some error in sending verification code sms/email.', userType, '', {
                err
            }, req.clientIp);
        });

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Verification code sent successfully.',
            data: {
                verificationCode: confirmationCode
            }
        });
    }).catch(err => {
        console.log(err)
        logController.createLog('error', 'high', 'There was some error in sending verification code.', userType, '', {
            err
        }, req.clientIp);
        return next({
            msgCode: err.msgCode || 20027
        });
    });
};

/** ******************************************** Confirm Reset Password Verification Code ***********************************************/
let validatePasswordResetCode = (req, res, next) => {
    const phoneNumber = _.trim(req.body.phoneNumber),
        verificationCode = parseInt(req.body.verificationCode),
        userType = _.trim(req.body.userType),
        currentTime = moment().utc().unix();

    let userTypeField = userType === 'user' ? 'isUser' : userType === 'sp' ? 'isSP' : '',
        phoneNumberField = userType === 'user' ? 'userData.phoneNumber' : userType === 'sp' ? 'spData.phoneNumber' : '';

    if (userTypeField === '' || phoneNumberField === '') {
        return next({
            msgCode: 20011
        });
    }
    return userHelper.isAccountExists({
        [userTypeField]: true,
        [phoneNumberField]: phoneNumber
    }, {}, (err, account) => {
        if (err) {
            return next(err);
        }
        if (!account) {
            return next({
                msgCode: 20029
            });
        }
        let accountVerificationCode = userType === 'user' ? account.userData ? account.userData.resetPassCode : '' : account.spData ? account.spData.resetPassCode : '',
            codeExpirationTime = userType === 'user' ? account.userData ? account.userData.resetPassCodeExpirationTime : '' : account.spData ? account.spData.resetPassCodeExpirationTime : '';
        if (verificationCode !== accountVerificationCode) {
            return next({
                msgCode: 20020
            });
        }
        if (codeExpirationTime < currentTime) {
            return next({
                msgCode: 20031
            });
        }
        req.accountData = account;
        return next();
    });
};

let resetPasswordConfirmationResponse = (req, res, next) => {
    return responseModule.successResponse(res, {
        success: 1,
        message: 'Reset Password code is verified successfully.',
        data: {}
    });
};

/** **************************************************************** Reset Password ************************************************/
let updatePassword = (req, res, next) => {
    let password = req.body.password,
        userType = req.originalUrl === '/api/v1/en/update/password' ? req.user.userType : _.trim(req.body.userType),
        phoneNumber = req.body.phoneNumber,
        updatedObj = {},
        filter = {};

    return commonLib.saltPassword(password, (err, maskedPassword) => {
        if (err) {
            logController.createLog('error', 'high', err, userType, '', {}, req.clientIp);
            return next({
                msgCode: 20032
            });
        }
        if (!maskedPassword) {
            return next({
                msgCode: 20032
            });
        }

        if (userType === 'user') {
            filter = {
                'userData.phoneNumber': phoneNumber
            };
            updatedObj = {
                'userData.password': maskedPassword.password,
                'userData.salt': maskedPassword.salt,
                'userData.resetPassCode': ''
            };
        } else if (userType === 'sp') {
            filter = {
                'spData.phoneNumber': phoneNumber
            };
            updatedObj = {
                'spData.password': maskedPassword.password,
                'spData.salt': maskedPassword.salt,
                'spData.resetPassCode': ''
            };
        } else {
            return next({
                msgCode: 20011
            });
        }

        if (req.originalUrl === '/api/v1/en/update/password') {
            filter = {
                _id: req.user._id
            };
        }

        return accounts.findOneAndUpdate(filter, {
            $set: updatedObj
        }, {
            new: true
        }).then(updatedUser => {
            if (!updatedUser) {
                return next({
                    msgCode: 20032
                });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Password reset successfully.',
                data: {}
            });
        }).catch(err => {
            logController.createLog('error', 'high', err, userType, '', {}, req.clientIp);
            return next({
                msgCode: 20032
            });
        });
    });
};

/** ********************************************************** Fetch Profile *****************************************************************/
let fetchProfile = (req, res, next) => {
    if (req.user.userType !== 'user' && req.user.userType !== 'sp') {
        return next({
            msgCode: 20036
        });
    }
    let userResponse = commonLib.generateAccountResponse(req.user, req.user.userType);

    return vehicleTypes.find({}, {
        name: 1
    }).lean().then(vehiclesFound => {
        if (vehiclesFound.length) {
            vehiclesFound.forEach(vehicle => {
                if (vehicle._id.equals(req.user.spData.vehicleType)) {
                    vehicle.isSelected = true;
                } else {
                    vehicle.isSelected = false;
                }
            });
        }
        userResponse.vehiclesFound = vehiclesFound;

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Profile is fetched successfully.',
            data: userResponse
        });
    });
};

/** ****************************************************** Update Profile ************************************************************/
let updateProfile = (req, res, next) => {
    let profileImage = req.body.profileImage,
        firstName = req.body.firstName,
        lastName = req.body.lastName,
        phoneNumber = req.body.phoneNumber,
        phoneNumberCode = req.body.phoneCode || '',
        streetAddress = req.body.streetAddress,
        city = req.body.city,
        state = req.body.state,
        vehicleTypeId = req.body.vehicleTypeId,
        vehiclePlateNumber = req.body.vehiclePlateNumber,
        postalCode = req.body.postalCode,
        dob = req.body.dob || 0,
        userType = req.user.userType;

    return accounts.findOne({
        _id: req.user._id
    }).then(accountFound => {
        if (!accountFound) {
            return next({
                msgCode: 20036
            });
        }
        if ((!accountFound.isUser && userType === 'user') || (!accountFound.isSP && userType === 'sp')) {
            return next({
                msgCode: 20036
            });
        }

        return updatedFields(firstName, lastName, userType, phoneNumber, phoneNumberCode, profileImage, accountFound, streetAddress, city, state, vehicleTypeId, vehiclePlateNumber, postalCode, dob,
            (err, updatedObj) => {
                if (err) {
                    return next(err);
                }
                return accounts.findOneAndUpdate({
                        _id: req.user._id
                    }, {
                        $set: updatedObj.fields
                    }, {
                        new: true
                    })
                    .then(updatedAccount => {
                        if (!updatedAccount) {
                            throw {
                                msgCode: 20036
                            };
                        }
                        if (updatedObj.phoneVerificationCode !== '') {
                            let vars = {
                                    name: firstName + ' ' + lastName,
                                    verificationCode: updatedObj.phoneVerificationCode
                                },
                                email = req.user.email,
                                phoneText = "Your OTP code for Updating Phone Number on Infinity Basket is " + updatedObj.phoneVerificationCode + ". For any issues, contact us at 051 8469501 or myinfinitybasket.com",
                                subject = 'Infinity: Verification Code';

                            commonLib.sendEmailAndSms(vars, phoneText, email, phoneNumber, subject, 'change_phone', err => {
                                logController.createLog('error', 'high', 'There was some error in sending phone verification code', userType, '', {
                                    err
                                }, req.clientIp);
                            });
                        }

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: 'Account info is updated successfully.',
                            data: commonLib.generateAccountResponse(updatedAccount, userType) || {}
                        });
                    });
            });
    });
};

let updatedFields = (firstName, lastName, userType, phoneNumber, phoneNumberCode, profileImage, accountFound, streetAddress, city, state, vehicleTypeId, vehiclePlateNumber, postalCode, dob, cb) => {
    let updatedObj = {},
        codeObject = {};
    new Promise((resolve, reject) => {
        if (userType === 'user') {
            updatedObj = {
                'userData.firstName': firstName,
                'userData.lastName': lastName
            };

            if (profileImage) {
                Object.assign(updatedObj, {
                    'userData.profileImage': profileImage
                });
            }

            if (accountFound.userData) {
                if (accountFound.userData.phoneNumber !== phoneNumber) {
                    return accounts.findOne({
                            $or: [{
                                'userData.phoneNumber': phoneNumber
                            }, {
                                'spData.phoneNumber': phoneNumber
                            }, {
                                'merchantData.phoneNumber': phoneNumber
                            }]
                        })
                        .then(isPhoneNumberExists => {
                            if (isPhoneNumberExists) {
                                if (isPhoneNumberExists.email !== accountFound.email) {
                                    return reject({
                                        msgCode: 20026
                                    });
                                }
                            }
                            codeObject = userHelper.generateVerificationCode(config.confirmationCodeLength, config.confirmAcctCodeExpiryMinutes);

                            Object.assign(updatedObj, {
                                'userData.resetPhoneNumber': phoneNumber,
                                'userData.resetPhoneNumberCode': phoneNumberCode,
                                'userData.phoneVerificationCode': codeObject.code,
                                'userData.phoneVerificationCodeExpirationTime': codeObject.expiryTime
                            });
                            return resolve();
                        }).catch(err => {
                            return reject({
                                msgCode: 20036
                            });
                        });
                } else {
                    return resolve();
                }
            }

        } else if (userType === 'sp') {
            updatedObj = {
                'spData.firstName': firstName,
                'spData.lastName': lastName
            };

            if (profileImage) {
                Object.assign(updatedObj, {
                    'spData.profileImage': profileImage
                });
            }
            if (streetAddress) {
                Object.assign(updatedObj, {
                    'spData.address.streetAddress': streetAddress
                });
            }
            if (city) {
                Object.assign(updatedObj, {
                    'spData.address.city': city
                });
            }
            if (state) {
                Object.assign(updatedObj, {
                    'spData.address.state': state
                });
            }
            if (postalCode) {
                Object.assign(updatedObj, {
                    'spData.address.postalCode': postalCode
                });
            }
            if (vehicleTypeId) {
                Object.assign(updatedObj, {
                    'spData.vehicleType': vehicleTypeId
                });
            }
            if (vehiclePlateNumber) {
                Object.assign(updatedObj, {
                    'spData.vehiclePlateNumber': vehiclePlateNumber
                });
            }
            if (dob) {
                Object.assign(updatedObj, {
                    'spData.dob': dob
                });
            }
            if (accountFound.spData) {
                if (accountFound.spData.phoneNumber !== phoneNumber) {
                    return accounts.findOne({
                            $or: [{
                                'userData.phoneNumber': phoneNumber
                            }, {
                                'spData.phoneNumber': phoneNumber
                            }, {
                                'merchantData.phoneNumber': phoneNumber
                            }]
                        })
                        .then(isPhoneNumberExists => {
                            if (isPhoneNumberExists) {
                                if (isPhoneNumberExists.email !== accountFound.email) {
                                    return reject({
                                        msgCode: 20026
                                    });
                                }
                            }
                            codeObject = userHelper.generateVerificationCode(config.confirmationCodeLength, config.confirmAcctCodeExpiryMinutes);
                            Object.assign(updatedObj, {
                                'spData.resetPhoneNumber': phoneNumber,
                                'spData.resetPhoneNumberCode': phoneNumberCode,
                                'spData.phoneVerificationCode': codeObject.code,
                                'spData.phoneVerificationCodeExpirationTime': codeObject.expiryTime
                            });
                            return resolve();
                        }).catch(err => {
                            return reject(err);
                        });
                } else {
                    return resolve();
                }
            }
        }
    }).then(() => {
        let code = '';
        if (codeObject !== {} && codeObject.code) {
            code = codeObject.code;
        }
        return cb(null, {
            fields: updatedObj,
            phoneVerificationCode: code
        });
    }).catch(err => {
        return cb(err);
    });
};
/** ********************************************** Confirm Phone Reset Code ************************************************************/
let validatePhoneResetCode = (req, res, next) => {
    let verificationCode = req.body.verificationCode,
        userType = req.user.userType,
        currentTime = moment().utc().unix();

    return accounts.findOne({
        _id: req.user._id
    }).then(accountFound => {
        if (accountFound) {
            let userUpdatedObj = {};
            if (accountFound.isUser && userType === 'user') {
                if (accountFound.userData) {
                    if (accountFound.userData.phoneVerificationCode !== verificationCode) {
                        return next({
                            msgCode: 20020
                        });
                    }
                    if (accountFound.userData.phoneVerificationCodeExpirationTime < currentTime) {
                        return next({
                            msgCode: 20021
                        });
                    }
                    userUpdatedObj = {
                        'userData.phoneNumber': accountFound.userData.resetPhoneNumber,
                        'userData.phoneNumberCode': accountFound.userData.phoneNumberCode,
                        'userData.resetPhoneNumber': '',
                        'userData.phoneVerificationCode': '',
                        'userData.phoneVerificationCodeExpirationTime': 0
                    };
                } else {
                    return next({
                        msgCode: 20022
                    });
                }
            } else if (accountFound.isSP && userType === 'sp') {
                if (accountFound.spData) {
                    if (accountFound.spData.phoneVerificationCode !== verificationCode) {
                        return next({
                            msgCode: 20020
                        });
                    }
                    if (accountFound.spData.phoneVerificationCodeExpirationTime < currentTime) {
                        return next({
                            msgCode: 20021
                        });
                    }
                    userUpdatedObj = {
                        'spData.phoneNumber': accountFound.spData.resetPhoneNumber,
                        'spData.phoneNumberCode': accountFound.spData.phoneNumberCode,
                        'spData.resetPhoneNumber': '',
                        'spData.phoneVerificationCode': '',
                        'spData.phoneVerificationCodeExpirationTime': 0
                    };
                } else {
                    return next({
                        msgCode: 20022
                    });
                }
            } else {
                return next({
                    msgCode: 20022
                });
            }

            return accounts.findOneAndUpdate({
                _id: req.user._id
            }, userUpdatedObj, {
                new: true
            }).then(updatedAccount => {
                if (updatedAccount) {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Phone is updated successfully.',
                        data: commonLib.generateAccountResponse(updatedAccount, userType) || {}
                    });
                } else {
                    return next({
                        msgCode: 20022
                    });
                }
            }).catch(err => {
                return next({
                    msgCode: 20022
                });
            });
        } else {
            return next({
                msgCode: 20022
            });
        }
    }).catch(err => {
        return next({
            msgCode: 20022
        });
    });
};

/** ***************************************************** Upload Profile Image *********************************************************/
let uploadProfileImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.profileImageMediumResizeDirectory,
            config.aws.s3.profileImageSmallResizeDirectory,
            config.aws.s3.productLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image is uploaded successfully.',
            data: {
                url: req.files[0].location
            }
        });
    } catch (err) {
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({
            msgCode: 20037
        });
    }
};

/** ***************************************************** Upload General Image *********************************************************/
let uploadImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.generalMediumResizeDirectory,
            config.aws.s3.generalSmallResizeDirectory,
            config.aws.s3.generalLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image is uploaded successfully.',
            data: {
                url: req.files[0].location
            }
        });
    } catch (err) {
        console.log(err)
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({
            msgCode: 20037
        });
    }
};

/** ***************************************************** Upload General Image *********************************************************/
let uploadImageMethod = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files.location,
            req.files.key.split('1000X1000/')[1],
            config.aws.s3.generalMediumResizeDirectory,
            config.aws.s3.generalSmallResizeDirectory,
            config.aws.s3.generalLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image is uploaded successfully.',
            data: {
                url: req.files.location
            }
        });
    } catch (err) {
        console.log(err)
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({
            msgCode: 20037
        });
    }
};

/** *********************************************************** Verify Version *******************************************************/
let verifyVersion = (req, res, next) => {
    let version = parseInt((req.query.version).toString().replace(/\./g, '')),
        deviceType = parseInt(req.query.deviceType), // android: 1, ios: 2
        role = parseInt(req.query.role); // user: 1, sp: 2, merchant: 3

    return settings.findOne({}, {
            appDetails: 1
        })
        .then(settingsFound => {
            if (!settingsFound || !settingsFound.appDetails.length) {
                return next({
                    msgCode: 20044
                });
            }
            let appData = settingsFound.appDetails.find(obj => {
                return obj.deviceType === deviceType && obj.appType === role;
            });

            if (!appData) {
                return next({
                    msgCode: 20045
                });
            }
            let updatedVersion = parseInt((appData.appVersion).toString().replace(/\./g, '')),
                isRequiresToUpdate = false;

            if (version < updatedVersion) {
                isRequiresToUpdate = true;
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Order list fetched successfully.',
                data: {
                    isRequiresToUpdate,
                    forceUpdate: appData.forceUpdate || false,
                    appLink: appData.appLink || '',
                }
            });
        }).catch(err => {
            logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
            return next({
                msgCode: 20044
            });
        });
};

let fetchCountryCodes = async (req, res, next) => {
    try {
        let fetchCodes = await countryCodes.find({}).lean();
        return responseModule.successResponse(res, {
            success: 1,
            message: '',
            data: {
                codes: fetchCodes || []
            }
        });
    } catch (err) {
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({
            msgCode: 20044
        });
    }
};

let deleteUserProfile = async (req, res, next) => {
    try {
        let id = req.user._id;

        await accounts.findOneAndUpdate({
            _id: id
        }, {
            $set: {
                isArchived: 1
            }
        });

        req.session.destroy(err => {
            req.logout();
            req.logOut();
        });

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Profile deleted successfully.',
            data: {}
        });

    } catch (err) {
        logController.createLog('error', 'high', err, '', '', {}, req.clientIp);
        return next({
            msgCode: 20057
        });
    }
};



module.exports = {
    accountSignUpPersonalInfo,
    addMailChimpContact,
    confirmVerificationCode,
    registerForPushNotification,
    sendSuccessEmail,
    confirmVerificationCodeResponse,
    accountLogin,
    loginSuccessResponse,
    logoutAccount,
    sendVerificationCode,
    validatePasswordResetCode,
    resetPasswordConfirmationResponse,
    updatePassword,
    fetchProfile,
    updateProfile,
    uploadProfileImage,
    uploadImage,
    validatePhoneResetCode,
    verifyVersion,
    uploadImageMethod,
    fetchCountryCodes,
    deleteUserProfile
};