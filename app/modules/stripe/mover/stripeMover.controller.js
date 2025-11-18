/*
    Programmer: Muhammad Raza
    Date: January 26, 2018.
*/

'use strict';
const requestIp = require('request-ip'),
    moment = require('moment'),
    winston = require('winston'),
    mongoose = require('mongoose'),
    asyncLib = require('async'),
    stripeLib = require('../stripe.library'),
    responseModule = require('../../../../config/response'),
    commonLib = require('../../globals/global.library'),
    notificationKeys = require('../../socketIo/socket_keys.json'),
    notificationMessages = require('../../socketIo/socketMessages.json'),
    spProfileAccount = mongoose.model('accounts'),
    // jobNotifications = mongoose.model('jobNotifications'),
    // userHelper = require('../../../modules/userAccounts/spUser/controller/helpers/spUser.helper'),
    logController = require('../../logger/controller/logging.controller');

let uploadVerificationDocuments = (req, res, next) => {
    if (req.userConnectedAccount) {
        return next();
    } else {
        asyncLib.parallel([
            (frontImageCB) => {
                let fileName = req.user.spData.documents.identityDocumentFront.split('general/');
                return stripeLib.uploadFileToStripe({
                    purpose: 'identity_document',
                    filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + '-image.jpg',
                    filePath: req.user.spData.documents.identityDocumentFront,
                }, (err, fileObject) => {
                    if (err) {
                        return frontImageCB(err);
                    }
                    req.stripeFrontDoc = fileObject.id;
                    return frontImageCB();
                });
            },
            (backImageCb) => {
                let fileName = req.user.spData.documents.drivingLicenseFront.split('general/');
                stripeLib.uploadFileToStripe({
                    purpose: 'identity_document',
                    filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + '-image.jpg',
                    filePath: req.user.spData.documents.drivingLicenseFront,
                }, (err, fileObjectBack) => {
                    if (err) {
                        return backImageCb(err);
                    }
                    req.stripeBackDoc = fileObjectBack.id;
                    return backImageCb();
                });
            }
        ], (err) => {
            if (err) {
                winston.error(err);
                return next({ msgCode: 1807 });
            } else {
                return next();
            }
        });
    }
};
let createConnectedAccount = (req, res, next) => {
    if (req.userConnectedAccount) {
        return next();
    } else {
        console.log('**********************************');
        console.log('**********************************');
        console.log('***** Connected Account Request send ******');
        console.log('**********************************');
        console.log('**********************************');
        let dob = moment.unix(req.user.spData.dob);
        let dateTime = moment().unix();
        const clientIp = requestIp.getClientIp(req);

        let userData = {
            country: 'GB',
            type: 'custom',
            requested_capabilities: ['card_payments', 'transfers'],
            business_type: 'individual',
            individual: {
                first_name: req.user.spData.firstName,
                last_name: req.user.spData.lastName,
                email: req.user.email,
                phone: req.user.spData.phoneNumber,
                dob: {
                    day: dob.get('date'),
                    month: (dob.get('month') + 1),
                    year: dob.get('year')
                },
                address: {
                    city: req.user.spData.address.city,
                    line1: req.user.spData.address.streetAddress,
                    line2: req.user.spData.address.streetAddress,
                    postal_code: req.user.spData.address.postalCode,
                    state: req.user.spData.address.state,
                    country: 'GB'
                },
                verification: {
                    document: {
                        back: req.stripeBackDoc,
                        front: req.stripeFrontDoc
                    },
                    additional_document: {
                        back: req.stripeBackDoc,
                        front: req.stripeFrontDoc
                    }
                }
            },
            tos_acceptance: {
                date: dateTime,
                ip: clientIp
            },
            business_profile: {
                mcc: '7392',
                name: req.user.spData.firstName + ' ' + req.user.spData.lastName,
                product_description: 'Home Healthcare Services utilizing a range of skilled and non skilled home Healthcare professionals ',
                support_phone: '+18444463889',
                url: 'Infinity.com',
            }
        };
        let accountId = req.user._id;
        return stripeLib.createConnectedAccount(accountId, userData, (err, cAccount) => {
            if (err) {
                console.log(err);
                if (err.message == 'Invalid GB postal code') {
                    return next({ msgCode: 1800 });
                }

                if (err.message == 'Must be at least 13 years of age to use Stripe') {
                    return next({ msgCode: 1802 });
                }

                if (err.message == `"${req.user.spData.phoneNumber}" is not a valid phone number`) {
                    return next({ msgCode: 1808 });
                }

                return next({ msgCode: 1801 });
            }
            if (cAccount) {
                req.userConnectedAccount = cAccount;
                return next();
            }
        });
    }

};

let stripeAccountResponse = (req, res, next) => {
    // logController.createLog('info', 'normal', req.user.spData.spProfileId.name + ' created/fetched stripe account successfully', req.user.userType, req.user._id, {}, req.clientIp);
    let connectedAccount = {
        last4: '',
        routingNum: '',
        isConnectedAccountExists: false
    };
    if (req.userConnectedAccount.externalAccounts.length > 0) {
        connectedAccount.last4 = req.userConnectedAccount.externalAccounts[0].last4;
        connectedAccount.routingNum = req.userConnectedAccount.externalAccounts[0].routing_number;
        connectedAccount.isConnectedAccountExists = true;
    }

    return responseModule.successResponse(res, {
        success: 1,
        message: 'Connected account created/fetched successfully.',
        data: connectedAccount
    });
};

let addBankAccountToConnectedAccount = (req, res, next) => {
    if (req.userConnectedAccount || req.merchantConnectedAccount) {
        let userData = {
            accountId: req.userConnectedAccount ? req.userConnectedAccount.connectedAccountId : req.merchantConnectedAccount.connectedAccountId,
            bankToken: req.body.bankToken ? req.body.bankToken : req.bankToken.id,
            spProfileId: req.user._id
        };
        return stripeLib.addBankAccountToConnectedAccount(userData, (err, cAccount) => {
            if (err) {
                winston.log(err);
                if (err.message == 'You cannot use a Stripe token more than once: ' + req.body.bankToken + '.') {
                    return next({
                        msgCode: 1804
                    });
                } else if (err.message == 'No such token: ' + req.body.bankToken) {
                    return next({
                        msgCode: 1806
                    });
                }
                return next({
                    msgCode: 1805
                });
            }
            if (cAccount) {
                // return next();
                return spProfileAccount.findOneAndUpdate({ _id: req.user._id }, { 'spData.bankInfo.accountNumber': req.body.accountNumber || '', 'spData.bankInfo.routingNumber': req.body.routingNumber || '' }, { new: true }).then(data => {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Bank account added successfully.',
                        data: {}
                    });
                });

            }
        });
    } else {
        logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to add bank account info but failed.', req.user.userType, req.user._id, {}, req.clientIp);
        return next({
            msgCode: 1803
        });
    }
};

let addBankAccountToConnectedAccountMerchant = (req, res, next) => {
    if (req.userConnectedAccount || req.merchantConnectedAccount) {
        let userData = {
            accountId: req.userConnectedAccount ? req.userConnectedAccount.connectedAccountId : req.merchantConnectedAccount.connectedAccountId,
            bankToken: req.bankToken.id,
            spProfileId: req.user._id
        };
        return stripeLib.addBankAccountToConnectedAccount(userData, (err, cAccount) => {
            if (err) {
                winston.log(err);
                if (err.message == 'You cannot use a Stripe token more than once: ' + req.body.bankToken + '.') {
                    return next({
                        msgCode: 1804
                    });
                } else if (err.message == 'No such token: ' + req.body.bankToken) {
                    return next({
                        msgCode: 1806
                    });
                }
                return next({
                    msgCode: 1805
                });
            }
            if (cAccount) {
                return next();
            }
        });
    } else {
        logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to add bank account info but failed.', req.user.userType, req.user._id, {}, req.clientIp);
        return next({
            msgCode: 1803
        });
    }
};

let getBankToken = (req, res, next) => {
    let data = {
        country: 'GB',
        currency: 'GBP',
        name: 'Vendor',
        accountNumber: req.body.accountNumber,
        routing: req.body.routingNumber
    };
    console.log('Token====')
    return stripeLib.generateBankAccountToken(data).then(token => {
        req.bankToken = token;
        return next();
    });
};

module.exports = {
    uploadVerificationDocuments,
    createConnectedAccount,
    addBankAccountToConnectedAccount,
    addBankAccountToConnectedAccountMerchant,
    stripeAccountResponse,
    getBankToken
};