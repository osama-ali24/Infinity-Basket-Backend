/**
 * Created by Bilal on 1/17/2018.
 */
const responseModule = require('../../../../config/response'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    winston = require('winston'),
    userAccount = mongoose.model('accounts'),
    jsonNotification = require('./notifyUser'),
    jsonKeys = require('../../socketIo/socket_keys'),
    lib = require('../../globals/global.library'),
    logger = require('../../logger/controller/logging.controller');


let updateUserStatus = (req, res, next) => {
    let status = _.trim(req.body.status);


    let filters = {
        _id: req.body.userId
    };
    let fields = {};

    if (status == 'block') {
        fields = {'userData.isBlocked': true};
    } else {
        fields = {'userData.isBlocked': false};
    }

    userAccount.findOneAndUpdate(filters, {$set: fields}, {new: true}).then(statusUpdated => {
        if (statusUpdated) {
            let socketNotificationData = {
                spId: statusUpdated._id,
                sound: 'default'
            };
            if (status === 'block') {
                    socketNotificationData.message = jsonNotification.userBlocked.en;
            }
            if (status === 'unblock') {
                    socketNotificationData.message = jsonNotification.userUnBlocked.en;
            }
            setTimeout(() => {
                lib.sendSocketDataAndNotification(jsonKeys.userAccountApproved, null, statusUpdated._id, 'user', socketNotificationData.message, socketNotificationData, socketNotificationData);
                if(statusUpdated.userData.isBlocked === true){
                    delete req.session[ statusUpdated.userData.sessionId ];
                    req.sessionStore.destroy(statusUpdated.userData.sessionId, err => {
                        if ( err ) {
                            next(err);
                        } else {
                            let sessionFields = {
                                'userData.sessionId': ""
                            };
                            userAccount.findOneAndUpdate(filters, {$set: sessionFields}, {new: true}).exec();
                        }
                    });
                }
            }, 5);
            logger.createLog('info', 'normal', req.user.email + ' has updated user status successfully', 'admin', req.user._id, {}, req.clientIp);
            responseModule.successResponse(res, {
                success: 1,
                message: 'User status updated successfully.',
                data: {statusUpdated: statusUpdated}
            });
        }
        else {
            return next({msgCode: 90007});
        }
    }).catch(err => {
        logger.createLog('error', 'high', req.user.email + ' tried to update user but failed', 'admin', req.user._id, {err}, req.clientIp);
        winston.error(err);
        return next({msgCode: 90004});
    });
};

let getAllUsers = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        search = _.trim(req.body.searchText) || '';


    let filters = {
        $or: [
            {
                'userData.firstName': {
                    $regex: search,
                    $options: 'i'
                }
            },
            {
                'userData.lastName': {
                    $regex: search,
                    $options: 'i'
                }
            }
        ],
        isUser: true
    };
    let fields = {};

    let totalRecords = 0;
    userAccount.count(filters).then(count => {
        totalRecords = count;
        return userAccount.find(filters, fields).skip(offset).limit(limit).sort({createdAt: -1});
    }).then((Users) => {
        logger.createLog('info', 'normal', req.user.email + ' has fetched user successfully', 'admin', req.user._id, {}, req.clientIp);
        responseModule.successResponse(res, {
            success: 1,
            message: 'Users fetched successfully.',
            data: {
                users: Users,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        logger.createLog('error', 'high', req.user.email + ' tried to fetch users but failed', 'admin', req.user._id, {err}, req.clientIp);
        winston.error(err);
        return next({msgCode: 90005});
    });

};

let getUserDetails = (req, res, next) => {
    let filters = {
        _id: req.params.userId
    };
    userAccount.findOne(filters).then(user => {
        logger.createLog('info', 'normal', req.user.email + ' has fetched user successfully', 'admin', req.user._id, {}, req.clientIp);
        responseModule.successResponse(res, {
            success: 1,
            message: 'User details fetched successfully.',
            data: {
                user: user
            }
        });
    }).catch(err => {
        winston.error(err);
        logger.createLog('error', 'high', req.user.email + ' tried to fetched user but failed', 'admin', req.user._id, {err}, req.clientIp);
        return next({msgCode: 90006});
    });
};


module.exports = {
    updateUserStatus,
    getAllUsers,
    getUserDetails

};
