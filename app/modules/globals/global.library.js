/*
    Programmer: Muhammad Waqar
    Date: February 13, 2018.
    This file will be used as common file for all routes of PamperMoi
*/

const { Account } = require('aws-sdk');

const asyncLib = require('async'),
    bcrypt = require('bcryptjs'),
    moment = require('moment'),
    // randomize = require('randomatic'),
    winston = require('winston'),
    ukPostcode = require("uk-postcode"),
    requestIp = require('request-ip'),
    mailer = require('../../../config/mailer'),
    sms = require('../../../config/sms'),
    passport = require('passport'),
    agendaHelper = require('../agenda/agenda.helper'),
    SALT_WORK_FACTOR = 10,
    _ = require('lodash'),
    mongoose = require('mongoose');

let fetchIPAdress = (req, res, next) => {
    const clientIp = requestIp.getClientIp(req);
    req.clientIp = clientIp;
    next();
};

let isValidPostalCode = (req, res, next) => {
    if (req.body.postalCode) {
        let postcode = ukPostcode.fromString(_.trim(req.body.postalCode)),
            phoneNumber = req.body.phoneNumber;
        checkingPhoneNumber = phoneNumber.split('+44');
        if (checkingPhoneNumber.length === 1) {
            return next({ msgCode: 20052 });
        }
        if (postcode.isValid()) {
            return next();
        } else {
            return next({ msgCode: 11072 });
        }
    }
    return next();
};

let isValidUKPostalCode = (req, res, next) => {
    if (req.body.postalCode) {
        let postcode = ukPostcode.fromString(_.trim(req.body.postalCode));
        if (postcode.isValid()) {
            return next();
        } else {
            return next({ msgCode: 11072 });
        }
    }
    return next();
};

let formatDate = dateTime => {
    return moment.utc(dateTime).format('YYYY-MM-DD');
};

let getUTCDateTime = dateTime => {
    return moment.utc(dateTime, 'YYYY-M-D');
};

let formatDateOfBirth = dateTime => {
    return moment.utc(dateTime, 'DD-MM-YYYY');
};

let saltPassword = (password, cb) => {
    bcrypt.genSalt(SALT_WORK_FACTOR, (err, salt) => {
        if (err) return cb(err);
        // hash the password using our new salt
        bcrypt.hash(password, salt, (err, hash) => {
            if (err) return cb(err);
            // override the cleartext password with the hashed one
            return cb(null, {
                salt: salt,
                password: hash
            });
        });
    });
};

let sendEmail = (email, body, vars, template) => {
    return new Promise((resolve, reject) => {
        mailer.sendEmailer(email, body, vars, template, err => {
            if (err) {
                return reject(err);
            } else {
                return resolve();
            }
        });
    });
};

let sendEmailAndSms = (vars, phoneText, email, phoneNumber, subject, template, cb) => {
    asyncLib.parallel([
        (mailCb) => {
            mailCb();
            sendEmail(email, subject, vars, template).then(() => {
                mailCb();
            }).catch(err => {
                mailCb(err);
            });
        },
        (SMSCb) => {
            if (phoneNumber) {
                let smsObject = {
                    to: phoneNumber,
                    text: phoneText,
                };

                sms.sendMessage(smsObject, (err) => {
                    if (err) {
                        return SMSCb();
                    } else {
                        return SMSCb();
                    }
                });
            } else {
                return SMSCb();
            }
        }
    ], err => {
        if (err) {
            return cb({ msgCode: 5041 });
        } else {
            return cb();
        }
    });
};

let isValidCanadianPostalAddress = (req, res, next) => {
    let regex = /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/;
    if (regex.test(req.body.postalCode)) {
        return next();
    } else {
        return next({ msgCode: 5034 });
    }
};

let sendSocketDataAndNotification = async(socketKeyAndNotificationType, socketRoom, userId, userType, notificationMessage, notificationData, resource, callback) => {
    try {
        let socketHelper = require('../socketIo/socket.controller');
        notificationData.appTitle = config.appTitle;
        resource.appTitle = config.appTitle;
        let pushType = 1,
            socket = { resource },
            socketConnected = await socketHelper.getGlobalUserSocket(userId, userType),
            roomId = 'userRoom:' + userType + ':' + userId;
        if (socketRoom) {
            console.log(1, 'emitting to room')
            await socketHelper.emitToRoom(socketRoom, socketKeyAndNotificationType, { socket });
        } else if (socketConnected) {
            console.log(2, 'checking connection')
            if (socketConnected.socketId.length > 0) {
                let singleSNS = 0;
                const allSockets = await io.in(roomId).allSockets();

                socketConnected.socketId.forEach(async connectedSocketId => {

                    if (allSockets.has(connectedSocketId)) {
                        await socketHelper.emitToRoom(roomId, socketKeyAndNotificationType, { socket });
                    } else {
                        await socketHelper.removeGlobalUserSocket(connectedSocketId, userType, userId);
                        if (userType != 'merchant') {
                            await pushJob(userId, notificationMessage, socketKeyAndNotificationType, notificationData, socketKeyAndNotificationType, userType, pushType);
                        }
                    }


                    // console.log(io.sockets.adapter.socketRooms(roomId.toString()), roomId);
                    // io.of('/').adapter.clients([roomId], async(err, connectedSockets) => {
                    //     if (connectedSockets && connectedSockets.length && connectedSockets.includes(connectedSocketId)) {
                    //         await socketHelper.emitToRoom(roomId, socketKeyAndNotificationType, { socket });
                    //     } else {
                    //         await socketHelper.removeGlobalUserSocket(connectedSocketId, userType, userId);
                    //         if (userType != 'merchant') {
                    //             await pushJob(userId, notificationMessage, socketKeyAndNotificationType, notificationData, socketKeyAndNotificationType, userType, pushType);
                    //         }
                    //     }
                    // });
                    if ((singleSNS === 0) && (userType === 'merchant')) {
                        singleSNS++;
                        await pushJob(userId, notificationMessage, socketKeyAndNotificationType, notificationData, socketKeyAndNotificationType, userType, pushType);
                    }
                });
            } else {
                await pushJob(userId, notificationMessage, socketKeyAndNotificationType, notificationData, socketKeyAndNotificationType, userType, pushType);
            }
        } else {
            await pushJob(userId, notificationMessage, socketKeyAndNotificationType, notificationData, socketKeyAndNotificationType, userType, pushType);
        }
    } catch (err) {
        // logController.createLog('error', 'high', 'Update Instructions', 'user', req.user._id, { err }, req.clientIp);
        return;
    };
};

let pushJob = async(userId, message, messageType, resource, statusCase, userType, pushType) => {

    await agendaHelper.pushJob({
        userId: userId,
        message: message,
        messageType: messageType,
        resource: resource,
        statusCase: statusCase,
        userType: userType
    }, pushType);

};

let categories = (categoriesObjects, next) => {
    let categories = [];
    let i = 0;
    asyncLib.whilst(() => {
            return i < categoriesObjects.length;
        },
        (loopCb) => {

            if (categories.length === 0) {
                let subCategory = {
                    _id: categoriesObjects[i]._id,
                    name: categoriesObjects[i].name
                };

                categories.push({
                    _id: categoriesObjects[i].merchantTypeId._id,
                    name: categoriesObjects[i].merchantTypeId.name,
                    subServices: [subCategory]
                });

                i++;
                return loopCb();
            } else {
                let index = _.findIndex(categories, { _id: categoriesObjects[i].merchantTypeId._id });
                let subCategory = {
                    _id: categoriesObjects[i]._id,
                    name: categoriesObjects[i].name
                };
                if (index > -1) {
                    categories[index].subServices.push(subCategory);
                } else {
                    categories.push({
                        _id: categoriesObjects[i].merchantTypeId._id,
                        name: categoriesObjects[i].merchantTypeId.name,
                        subServices: [subCategory]
                    });
                }
                i++;
                return loopCb();
            }

        },
        (err) => {
            if (err) {
                return next(err);
            } else {
                return next(null, categories);

            }
        }
    );
};

let findDistanceLatLng = (lat1, lon1, lat2, lon2) => {

    let R = 6371; // Radius of the earth in km
    let dLat = deg2rad(lat2 - lat1); // deg2rad below
    let dLon = deg2rad(lon2 - lon1);
    let a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    let c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var d = R * c; // Distance in km
    return d * 1000;
};

function deg2rad(deg) {
    return deg * (Math.PI / 180);
}

let formatMultipleDates = (dateTime1, dateTime2, format) => {

    return moment.utc(dateTime1).format(format) + ' to ' + moment.utc(dateTime2).format(format);
};

let formatMultipleDatesWithMultipleFormats = (dateTime1, dateTime2, format1, format2) => {
    return moment.unix(dateTime1).format(format1) + ' to ' + moment.unix(dateTime2).format(format2);
};

let formatDateSingle = (dateTime1, format) => {
    return moment.utc(dateTime1).format(format);
};

if (typeof(Number.prototype.toRad) === 'undefined') {
    Number.prototype.toRad = function() {
        return this * Math.PI / 180;
    };
}

let findDistance = (start, end, decimals = 2, cb) => {

    let earthRadius = 6371, // km
        lat1, lat2, lon1, lon2;

    lat1 = parseFloat(start.lat);
    lat2 = parseFloat(end.lat);
    lon1 = parseFloat(start.long);
    lon2 = parseFloat(end.long);

    let dLat = (lat2 - lat1).toRad();
    let dLon = (lon2 - lon1).toRad();
    lat1 = lat1.toRad();
    lat2 = lat2.toRad();

    let a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    let c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    let d = earthRadius * c;
    return cb(null, (Math.round(d * Math.pow(10, decimals)) / Math.pow(10, decimals)));
};

let generateAccountResponse = (user, userType) => {
    if (userType === 'user') {
        return {
            id: user._id,
            firstName: user.userData.firstName || '',
            lastName: user.userData.lastName || '',
            email: user.email,
            phoneNumber: user.userData.phoneNumber || '',
            phoneCode: user.userData.phoneNumberCode || '',
            profileImage: user.userData.profileImage || '',
            verificationCode: user.userData.phoneVerificationCode || '',
            userType: userType,
            facebookId: user.userData.facebookId,
            facebookEmailUpdate: user.userData.facebookEmailUpdate,
            facebookPasswordUpdate: user.userData.facebookPasswordUpdate,
            isBlocked: user.userData.isBlocked,
            appleId: user.userData.appleId,
            isAppleAccountUpdate: user.userData.isApplePhoneUpdate,
            isAppleAccount: user.userData.isAppleAccount
        };
    } else if (userType === 'sp') {
        return {
            id: user._id,
            firstName: user.spData.firstName || '',
            lastName: user.spData.lastName || '',
            email: user.email,
            profileImage: user.spData.profileImage || '',
            phoneNumber: user.spData.phoneNumber || '',
            phoneCode: user.userData.phoneNumberCode || '',
            userType: userType,
            streetAddress: user.spData.address.streetAddress || '',
            city: user.spData.address.city || '',
            state: user.spData.address.state || '',
            country: user.spData.address.country || '',
            postalCode: user.spData.address.postalCode || '',
            verificationCode: user.spData.phoneVerificationCode || '',
            vehiclePlateNumber: user.spData.vehiclePlateNumber || '',
            isAdminVerified: user.spData.isAdminVerified,
            isBlocked: user.spData.isBlocked,
            isOnline: user.spData.isOnline,
            dob: user.spData.dob || 0,
        };
    } else if (userType === 'admin') {
        return {
            id: user._id,
            firstName: user.adminData.firstName || '',
            lastName: user.adminData.lastName || '',
            email: user.email,
            userType: userType
        };
    } else if (userType === 'merchant') {
        return {
            id: user._id,
            name: user.merchantData.name,
            email: user.email,
            userType: userType
        };
    } else {
        return;
    }
};

let authenticateAccount = (req, res, next, userType) => {
    console.log(userType)
    passport.authenticate(userType, (err, acct, info) => {
        console.log("error 0:",acct, err, info)
        if (err) {

            console.log("error1 ", err)
            return next(err);
            
        }
        if (!acct) {
            console.log("error2 ")
            return next(info);
        }
        req.logIn(acct, (err) => {
            if (err) {
                console.log("error3 ", err)
                return next(err);
            }
            req.acct = acct;
            next();
        });
    })(req, res, next);
};

let isValidObjectId = value => {
    let checkForHexRegExp = new RegExp('^[0-9a-fA-F]{24}$');

    if (checkForHexRegExp.test(value)) {
        return true;
    } else {
        return false;
    }
};

let checkArrayElementNotDulicate = array => {
    if (array && array.length > 1) {
        let values = _.filter(array, (value, index, iteratee) => {
            return _.includes(iteratee, value, index + 1);
        });

        if (values.length)
            return false;
        else
            return true;
    } else {
        return true;
    }
};

let findCity = (latitude, longitude, cb) => {
    const long = parseFloat(_.trim(longitude)) || 0,
        lat = parseFloat(_.trim(latitude)) || 0;

    let cityFilter = {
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
    let cities = mongoose.model('cities');

    return cities.findOne(cityFilter).then(cityFound => {
        cb(null, cityFound);
    }).catch(err => {
        cb(err);
    });
};

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if (!result.isEmpty()) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({ msgCode: errors[0] });
        } else {
            return next();
        }
    });
};

// let generateAlias = (alias) => {

//     alias = alias.toLowerCase();

//     alias = alias.trim();

//     alias = alias.replace(/ /g, "_");

//     return `${alias}_${Date.now()}`;
// }

//this function is created to prevent app crash. the above one was the old version which was crashing the app
let generateAlias = (alias) => {
    try {
        // Handle null / undefined / non-string values
        if (!alias || typeof alias !== 'string') {
            winston.warn('generateAlias called with invalid alias', { alias });
            return `alias_${Date.now()}`;
        }

        alias = alias.toLowerCase().trim();

        // Replace spaces with underscore
        alias = alias.replace(/\s+/g, "_");

        // Remove special characters (recommended)
        alias = alias.replace(/[^a-z0-9_]/g, "");

        return `${alias}_${Date.now()}`;
    } catch (err) {
        winston.error('generateAlias error', err);
        return `alias_${Date.now()}`;
    }
};


let timeConvert = (n) => {
    if (n || n == 0) {
        let num = n,
            hours = (num / 60),
            rhours = Math.floor(hours),
            minutes = (hours - rhours) * 60,
            rminutes = Math.round(minutes);

        if (rhours > 0 && rminutes > 0) {
            return rhours + ' hr ' + rminutes + ' min.';
        }

        if (rhours > 0 && rminutes === 0) {
            return rhours + ' hr.';
        }

        if (rhours === 0 && rminutes > 0) {
            return rminutes + ' min.';
        }

        if (!n) {
            return 0 + ' min. ';
        }
    } else {
        return n;
    }
};

module.exports = {
    fetchIPAdress,
    isValidPostalCode,
    formatDate,
    getUTCDateTime,
    formatDateOfBirth,
    saltPassword,
    sendEmail,
    sendEmailAndSms,
    isValidCanadianPostalAddress,
    sendSocketDataAndNotification,
    categories,
    formatMultipleDates,
    formatDateSingle,
    findDistance,
    formatMultipleDatesWithMultipleFormats,
    generateAccountResponse,
    authenticateAccount,
    isValidObjectId,
    checkArrayElementNotDulicate,
    findCity,
    validationResponse,
    findDistanceLatLng,
    isValidUKPostalCode,
    generateAlias,
    timeConvert
};
