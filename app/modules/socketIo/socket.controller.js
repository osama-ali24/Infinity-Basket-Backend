/**
 * Created by Raza on 17/8/2017.
 */
'use strict'; // NOSONAR
const winston = require('../../../config/winston'),
    chalk = require('chalk'),
    jsonKeys = require('./socket_keys.json'),
    mongoose = require('mongoose'),
    accountss = mongoose.model('accounts'),
    globalOnlineUsers = mongoose.model('globalOnlineUsers'),
    orderNotifications = mongoose.model('orderNotifications');

let addGlobalUserSocket = (userId, userType, socket) => {
    if (userId) {
        let updateFields = ''; // (userType === 'merchant') ? { $addToSet: { socketId: socket.id } } : {socketId: [socket.id]};
        if (userType === 'merchant') {
            // updateFields = { $addToSet: { socketId: socket.id } };
            updateFields = { socketId: [socket.id] };
            accountss.findOneAndUpdate({ _id: userId, 'merchantData.sessions.sessionId': socket.request.sessionID }, { $set: { 'merchantData.sessions.$.socketId': socket.id } }).exec();
        } else {
            updateFields = { socketId: [socket.id] };
        }
        return globalOnlineUsers.findOneAndUpdate({
            userId: userId,
            userType: userType
        }, { $set: updateFields }, { upsert: true }).then(data => {
            winston.info('User Added Gloabals Successfully');
        });
    } else {
        return null;
    }
};

let removeGlobalUserSocket = async(socketId, userType, userId) => {
    // let socketCheck = global.io.sockets.connected[socketId];
    let socketCheck = await io.of('/').sockets.get(socketId);
    if (!socketCheck) {
        let updateFields = ''; // (userType === 'merchant') ? { $pull: { socketId: socketId } } : {socketId: []};
        if (userType === 'merchant') {
            updateFields = { $pull: { socketId: socketId } };
            accountss.findOneAndUpdate({ _id: userId, 'merchantData.sessions.socketId': socketId }, { $set: { 'merchantData.sessions.$.socketId': '' } }).exec();
        } else {
            updateFields = { socketId: [] };
        }
        globalOnlineUsers.update({
            userId: userId,
            userType: userType
        }, updateFields).then(user => {
            winston.info(chalk.green('Removing socket id from mongodb for user id = ' + userId));
            return user;
        }).catch(err => {
            winston.error(chalk.red('There was error removing socket from mongodb'));
            winston.error(err);
        });
    } else {
        winston.info(chalk.green('socket Id is still connected'));
    }
};

let getGlobalUserSocket = (userId, userType) => {
    if (userId) {
        return globalOnlineUsers.findOne({ userId: userId, userType: userType }).then(sockets => {
            if (sockets) {
                return sockets;
            } else {
                return null;
            }
        });
    } else {
        return null;
    }
};

let emitToSocket = (key, socketId, userId, userType, socketData) => {
    // if (io.sockets.connected[socketId]) {
    //     winston.info('Emiting to User Socket: ' + socketId + ' &key=' + key);
    //     console.log(socketData);
    //     io.sockets.connected[socketId].emit(key, socketData);
    //     return;
    // } else {
    //     winston.error(chalk.red('Disconnected User SocketId=' + socketId));
    //     return removeGlobalUserSocket(socketId, userType, userId);
    // }

    const socket = global.io.of('/').sockets.get(socketId);
    if (socket) {
        winston.info(chalk.green('Emiting to User Socket: ' + socketId + ' &key=' + key));
        socket.emit(key, socketData, (response) => {
            winston.info(chalk.green('User Socket Acknowledgement : ' + response.status));
        });
        return;
    } else {
        winston.error(chalk.red('Disconnected User SocketId=' + socketId));
        return removeGlobalUserSocket(socketId, userType, userId);
    }
};

let emitToRoom = (room, key, socketData) => {
    winston.info('Emiting to Room: ' + room + ' &key=' + key + ' & data=' + JSON.stringify(socketData));
    io.to(room).emit(key, socketData);
    return;
};

let checkIfSocketConnected = socketId => {
    return io.of('/').sockets.get(socketId);
};

let updateLocation = (userId, userType, data, room, cb) => {
    let coordinates = [];

    coordinates[0] = data.long;
    coordinates[1] = data.lat;

    let update = {
        $set: {
            'spData.currentLocation': {
                type: 'Point',
                coordinates: coordinates
            }
        }
    };

    console.log(userId, update)

    accountss.update({ _id: userId }, update).exec();

    if (io.sockets.adapter.rooms[room] && io.sockets.adapter.rooms[room].length > 1) {
        return cb(1);
    }

    return cb(0);
};

let updateNotificationRead = (userId, userType, data, cb) => {
    const notificationId = data.notificationId;

    let update = {
            $set: {
                isRead: true
            }
        },
        socketConnected = null;


    return orderNotifications.update({ _id: notificationId }, update, { new: true }, (err, updatedAccount) => {
        if (err) {
            return cb(err);
        } else {
            return getGlobalUserSocket(userId, userType).then(socketConnectedArray => {
                socketConnected = socketConnectedArray;
                let filter = (userType === 'merchant') ? { merchantId: userId, isRead: false } : { orderStatus: 13, isRead: false };
                return orderNotifications.count(filter);
            }).then(notificationBadge => {
                if (socketConnected.socketId.length > 0) {
                    socketConnected.socketId.forEach(connectedSocketId => {
                        let socket = {
                            resource: {
                                badge: notificationBadge
                            }
                        };
                        if (checkIfSocketConnected(connectedSocketId)) {
                            return emitToSocket(jsonKeys.merchantOrderCountRefresh, connectedSocketId, userId, userType, { socket });
                        }
                    });
                }
                return cb(null, updatedAccount);
            }).catch(err => {
                return cb(err);
            });
        }
    });
};

let createRoom = (room, userId, socket) => {
    socket.join(room);
};

let deleteRoom = (room, userId, socket) => {
    socket.leave(room);
};

module.exports = {
    addGlobalUserSocket,
    removeGlobalUserSocket,
    getGlobalUserSocket,
    emitToSocket,
    emitToRoom,
    checkIfSocketConnected,
    updateLocation,
    updateNotificationRead,
    createRoom,
    deleteRoom
};