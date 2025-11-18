/**
 * Created by Raza on 17/8/2017.
 */
'use strict';

const _ = require('lodash'),
    winston = require('../winston'),
    chalk = require('chalk'),
    // mongoose = require('mongoose'),
    socketHelper = require('../../app/modules/socketIo/socket.controller'),
    jsonKeys = require('../../app/modules/socketIo/socket_keys.json');

module.exports = function (socket) {
    let userId = socket.request.user._id;

    const s = chalk.green('socket.io[' + userId + ']');

    let sessionId = socket.request.sessionID,
        userType = '';

    if (sessionId) {
        if (socket.request.user.userData.sessionId === sessionId) {
            userType = 'user';
        } else if (socket.request.user.spData.sessionId === sessionId) {
            userType = 'sp';
        } else if (socket.request.user.merchantData.sessions.find(o => o.sessionId === sessionId)) {
            userType = 'merchant';
        } else if (socket.request.user.adminData.sessionId === sessionId) {
            userType = 'admin';
        } else {
            winston.error('UnKnown user socket connection request.');
            return;
        }
    }

    let roomId = 'userRoom:' + userType + ':' + userId;
    socketHelper.addGlobalUserSocket(userId, userType, socket);
    let name = userType === 'user' ? socket.request.user.userData.firstName + ' ' + socket.request.user.userData.lastName : userType === 'merchant' ? socket.request.user.merchantData.name : socket.request.user.spData.firstName + ' ' + socket.request.user.spData.lastName;
    winston.info(s + chalk.green('++++++++CONNECTED+++++++ uid: ') + userId + ' socketId: ' + socket.id + ' ' + name);

    console.log('Adding to room:' + roomId);
    socket.join(roomId);

    let trackingRoom = userId + '_' + jsonKeys.locationTrackingRoom;
    if (userType === 'sp') {
        socketHelper.createRoom(trackingRoom, userId, socket);
    }

    socket.on('disconnect', function () {
        winston.log('info', chalk.red('******************* User Disconnected ******************'));
        winston.log('info', s + chalk.red('++++++++++++++DISCONNECTED-+++++++++++') + userId + ' socketId: ' + socket.id + ' ' + name);
        socketHelper.deleteRoom(trackingRoom, userId, socket);

        socket.leave(roomId);
        socketHelper.removeGlobalUserSocket(socket.id, userType, socket.request.user._id);
    });

    // reconnection Failed
    socket.on('reconnect_failed', () => {
        winston.info('***************Reconnection Failed**********************');
        winston.info(chalk.red(socket.id));
        winston.info('***************Reconnection Failed**********************');
        socketHelper.removeGlobalUserSocket(socket.id, userType, socket.request.user._id);
    });

    // connection restored
    socket.on('reconnect', () => {
        winston.info('***************Reconnection Success**********************');
        winston.info(chalk.red(socket.id));
        socketHelper.addGlobalUserSocket(socket.request.user._id, userType, socket);
        winston.info('***************Reconnection Success**********************');
    });

    // connection restored
    socket.on('reconnecting', () => {
        winston.info('***************Reconnection Attempt**********************');
        winston.info(chalk.red(socket.id));
        winston.info('***************Reconnection Attempt**********************');
    });

    // Update Notifications isRead
    socket.on(jsonKeys.merchantNotificationRead, (data, acknowledgement) => {
        winston.info('***************Updating Notification isRead**********************');
        if (data.notificationId) {
            return socketHelper.updateNotificationRead(userId, userType, data, (err, updatedAccount) => {
                // Socket Acknowledgement
                if (err) {
                    winston.error(err);
                    acknowledgement(err);
                }
                if (updatedAccount) {
                    acknowledgement({
                        socket: {
                            resource: {
                                notificationId: data.notificationId,
                                notificationRead: true
                            }
                        }
                    });
                }
            });
        }
    });

    // SP Location Update
    socket.on(jsonKeys.spLocationUpdate, (data, acknowledgement) => {
        winston.info('***************Socket Location Update**********************');
        if (data.lat && data.long) {
            return socketHelper.updateLocation(userId, userType, data, trackingRoom, (emitToRoom) => {
                // Socket Acknowledgement
                if (emitToRoom) {
                    let resource = { lat: data.lat, long: data.long },
                        socket = { resource };
                    socketHelper.emitToRoom(trackingRoom, jsonKeys.spLocationTracking, { socket });
                }
                acknowledgement({
                    socket: {
                        resource: {
                            locationUpdated: true,
                            lat: data.lat,
                            long: data.long
                        }
                    }
                });
            });
        }
    });

    // SP Tracking Start
    socket.on(jsonKeys.spStartTracking, function (data) {
        if (data.spId) {
            winston.info('***************Socket SP Tracking Started**********************');
            let room = data.spId + '_' + jsonKeys.locationTrackingRoom;
            socket.join(room);
        }
    });

    // SP Tracking Stop
    socket.on(jsonKeys.spStopTracking, function (data) {
        if (data.spId) {
            winston.info('***************Socket SP Tracking Stopped**********************');
            let room = data.spId + '_' + jsonKeys.locationTrackingRoom;
            socket.leave(room);
        }
    });





};