/*
    Programmer: Muhammad Waqar
    Date: March 01, 2018.
    This file will be used for push notifications
*/
'use strict'; // NO SONAR

const mongoose = require('mongoose'),
    SNS = require('./sns'),
    _SNS = SNS.initialize(),
    promise = require('bluebird'),
    winston = require('winston');

let generateEndPoint = req => {
    if (!req.body.deviceToken) {
        return promise.resolve();
    }
    console.log('Hererere');
    return makeEndPointForNotifications(req.body.deviceType, req.body.deviceToken, req.body.userType).catch(err => {
        return promise.reject(err);
    });
};

let makeEndPointForNotifications = (deviceType, deviceToken, userType) => {
    console.log('Devi', deviceType);
    let applicationArn = '';
    if (deviceType === 'android') {
        applicationArn = SNS.androidPlatformApplicationArn();
    } else if (deviceType === 'ios') {

        console.log('Regegegegeg');

        applicationArn = SNS.iosPlatformApplicationArn(userType);
    }

    console.log('applicationArn', applicationArn);
    return new promise((resolve, reject) => {
        // if ( deviceType !== 'ios' ) { // To be removed
        _SNS.createPlatformEndpoint({
            PlatformApplicationArn: applicationArn,
            Token: deviceToken
        }, (err, data) => {
            if (err) {
                console.log('err', err);
                return reject(err);
            } else {
                console.log('datata', data);
                return resolve(data.EndpointArn);
            }
        });
        // } else { // To be removed
        //     return resolve('www.google.com');
        // } // To be removed
    });
};

let sendPush = (endPoint, message, messageType, type, senderName, badgeCount, resourceId, status) => {
    try {
        winston.info('sending push to', endPoint);

        let data = {
                alert: message,
                sound: 'default',
                badge: badgeCount,
                resource: resourceId,
                type: type,
                senderName: senderName
            },
            payload = {
                default: message,
                APNS: {
                    aps: data
                },
                APNS_SANDBOX: {
                    aps: data
                },
                GCM: {
                    data: data
                }
            };

        if (messageType === 'spOrderRequest' && payload.APNS && payload.APNS.aps) {
            payload.APNS.aps.sound = 'uber_driver_2019.mp3'
        }

        payload.APNS = JSON.stringify(payload.APNS);
        payload.APNS_SANDBOX = JSON.stringify(payload.APNS_SANDBOX);
        payload.GCM = JSON.stringify(payload.GCM);
        payload = JSON.stringify(payload);

        console.log(payload)
        return new promise(resolve => {
            _SNS.publish({
                Message: payload,
                /* required */
                TargetArn: endPoint,
                MessageStructure: 'json'
            }, (err, data) => {
                if (err && err.code === 'EndpointDisabled') {
                    // if error remove endPoint
                    winston.info('error', err);
                } else if (err) {
                    winston.info('error', err);
                } // an error occurred
                else {
                    winston.info('success', data);
                    return resolve(data);
                }
            });
        });
    } catch (err) {
        winston.error("Sending Push Notification Error: ", err);
        return;
    }

};

module.exports = {
    generateEndPoint,
    sendPush
};