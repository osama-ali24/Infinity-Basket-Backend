/*
    Programmer: Muhammad Waqar
    Date: March 01, 2018.
    This file will be used for push notifications
*/

const winston = require('winston'),
    Agenda = require('agenda'),
    chalk = require('chalk'),
    mongoose = require('mongoose'),
    accounts = mongoose.model('accounts'),
    notifications = require('./notifications');

let agenda = new Agenda({
    db: {
        address: config.mongodb.host + config.mongodb.db_name
    }
});

agenda.on('ready', () => {
    winston.info('Agenda Started.');
    agenda.start();
});

// Push Notifications Job
agenda.define('pushNotification', {
    priority: 'high'
}, job => {
    const information = job.attrs.data.notificationInfo;
    // type = job.attrs.data.type;

    let messageType = information.messageType || '',
        userId = information.userId || '123',
        userType = information.userType || 'user',
        message = information.message || 'Infinity',
        senderName = information.senderName || 'Infinity',
        badge = information.badge || 0,
        resource = (information.resource) ? information.resource : information.resource || '',
        status = information.statusCase || '';

    winston.info(chalk.green('Agenda triggered for General notification for user: ' + userId));

    accounts.findOne({ _id: userId }).then(account => {
        let snsToken = '',
            session = '';
        if (account && userType === 'user') {
            if (account.userData) {
                snsToken = account.userData.snsToken;
                session = account.userData.sessionId;
            }
        } else if (account && userType === 'sp') {
            if (account.spData) {
                snsToken = account.spData.snsToken;
                session = account.spData.sessionId;
            }
        } else if (account && userType === 'merchant') {
            if (account.merchantData) {
                snsToken = account.merchantData.sessions.length > 0;
                session = account.merchantData.sessions.length > 0;
            }
        }

        if (account && snsToken && session) {
            if (userType === 'merchant') {
                account.merchantData.sessions.forEach(user => {
                    if (user.socketId === '' && user.snsToken) {
                        notifications.sendPush(user.snsToken, message, messageType, messageType, senderName, badge, resource, status);
                    }
                });
            } else {
                notifications.sendPush(snsToken, message, messageType, messageType, senderName, badge, resource, status);
            }
        }
    });
});

agenda.on('success:pushNotification', job => {
    winston.info(chalk.green('push sending success to ' + job.attrs.data.notificationInfo.userId));
    job.remove();
});

agenda.on('fail:pushNotification', job => {
    winston.info(chalk.red('Push sending failed to user ' + job.attrs.data.notificationInfo.userId));
});