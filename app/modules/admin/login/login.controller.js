/**
 * Created by Majid on 5/9/2018.
 */
const winston = require('winston'),
    _ = require('lodash'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library.js'),
    pushNotification = require('../../../../config/notifications'),
    mongoose = require('mongoose'),
    accounts = mongoose.model('accounts');


let adminLogInAccount = (req, res, next) => {
    const email = _.trim(req.body.email);

    return accounts.count({ isAdmin: true, email: email }).then(adminFound => {
        if (adminFound) {
            req.userType = 'admin';
            return globalLib.authenticateAccount(req, res, next, req.userType);
        } else {
            throw { msgCode: 2002 };
        }
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: err.msgCode || 2003 });
    });

};

let merchantLogInAccount = (req, res, next) => {
    console.log("merchantloginaccount")
    const email = _.trim(req.body.email);

    return accounts.count({ isMerchant: true, email: email }).then(merchantFound => {
        if (merchantFound) {
            
            req.userType = 'merchant';
            console.log("merchantFoundabove");
            return globalLib.authenticateAccount(req, res, next, req.userType);
        } else {
            throw { msgCode: 2002 };
        }
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: err.msgCode || 2003 });
    });

};

let loginSuccessResponse = (req, res, next) => {
    console.log("loginsuccessresponse")
    if (req.userType == 'merchant') {
        if (!(req.user.merchantData.sessions.find(o => o.deviceToken === req.currentSession.deviceToken))) {
            req.user.merchantData.sessions.push(req.currentSession);
        }
        // accounts.update({_id: req.user._id, isMerchant: true},{$addToSet: { 'merchantData.sessionId': req.sessionID}}).exec();
    } else {
        accounts.update({ isAdmin: true }, { $set: { 'adminData.sessionId': req.sessionID } }).exec();
    }

    return responseModule.successResponse(res, {
        success: 1,
        message: 'Account login successfully.',
        data: {
            account: globalLib.generateAccountResponse(req.user, req.userType)
        }
    });
};

let logOutAccount = (req, res, next) => {

    let updateObj = {};

    if (req.user.userType === 'merchant') {
        updateObj = {
            $pull: {
                'merchantData.sessions': {
                    sessionId: req.sessionID
                }
            }
        };
    } else {
        updateObj = {
            $set: {
                'adminData.sessionId': ''
            }
        };
    }
    return accounts.findOneAndUpdate({ _id: req.user._id }, updateObj, { new: true }).then(updated => {
        if (updated) {
            req.session.destroy(function(err) {
                if (err) return next(err);
                req.logOut();
                return res.json({
                    success: 1,
                    response: 200,
                    message: 'You have been successfully logged out.',
                    data: {}
                });
            });
        } else {
            throw { msgCode: 2006 };
        }
    }).catch(err => {
        winston.error(err);
        return next({ msgCode: 2006 });
    });

};

let getCurrentAccount = (req, res, next) => {

    return responseModule.successResponse(res, {
        success: 1,
        message: 'Account fetched successfully.',
        data: {
            account: globalLib.generateAccountResponse(req.user, req.user.userType)
        }
    });
};

let registerForPushNotification = (req, res, next) => {
    console.log("registerforpushnotification")
    if (req.userType === 'merchant') {
        return pushNotification.generateEndPoint(req).then(endPoint => {
            /* if (!endPoint) {
                throw { msgCode: 2004 };
            }*/
           
            let filter = { _id: req.user._id },
                updatedObj = {};
            req.currentSession = {
                sessionId: req.sessionID,
                deviceToken: req.body.deviceToken || '',
                deviceType: req.body.deviceType || 'web',
                snsToken: endPoint || ''
            };

            updatedObj = {
                $addToSet: {
                    'merchantData.sessions': req.currentSession
                }
                // 'merchantData.sessionId': req.sessionID,
                // 'merchantData.deviceType': req.body.deviceType,
                // 'merchantData.deviceToken': req.body.deviceToken,
                // 'merchantData.snsToken': endPoint
            };
            // req.user.merchantData.sessionId = req.sessionID;

            if (endPoint) {
                accounts.update({ filter }, { $pull: { 'merchantData.sessions': { snsToken: endPoint } } }, { new: true }).exec();
            }

            return accounts.findOneAndUpdate(filter, updatedObj, { new: true }).then(updatedUser => {
                if (updatedUser) {
                    return next();
                } else {
                    throw { msgCode: 2005 };
                }
            }).catch(err => {
                winston.error(err);
                return next({ msgCode: err.msgCode || 2005 });
            });
        });
    } else {
        return next();
    }
};

module.exports = {
    adminLogInAccount,
    merchantLogInAccount,
    loginSuccessResponse,
    logOutAccount,
    getCurrentAccount,
    registerForPushNotification
};