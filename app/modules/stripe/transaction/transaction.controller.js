/*
    Programmer: Muhammad Raza
    Date: February 06, 2018.
*/

const async = require('async');
// const mailer = require('../../../../config/mailer');
const stripeLib = require('../stripe.library');
const mongoose = require('mongoose');
const stripeTransactions = mongoose.model('stripeTransactions');
const stripe = require('stripe')(config.stripe.secretKey);
const stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts');
const stripeCustomers = mongoose.model('stripeCustomers');

let saveTransaction = (userId, spId, transactionType, sTransaction, jobId, cb) => {
    let newTransaction = {
        jobId: jobId,
        stripeTransactionId: sTransaction.id,
        userId: userId,
        type: transactionType,
        details: sTransaction
    };
    if (spId !== null) {
        newTransaction.spProfileId = spId;
    }
    const stripeTransaction = new stripeTransactions(newTransaction);
    return stripeTransaction.save(err => {
        if (err) {
            return cb(err);
        }
        cb(null, stripeTransaction);
    });
};

// let createTransaction = (userId, moverIds, transactionType, transactionAmount, currency, jobData, cb) => {
//     console.log("-===---->",userId, moverIds, transactionType, transactionAmount, currency, jobData);
//     let stripeCustomerId = '',
//         stripeConnectedAccountId = '',
//         filter = { userId: userId },
//         fields = { customerId: 1 };
//
//     return stripeCustomers.findOne(filter, fields).then(uAccount => {
//         if ( uAccount ) {
//             stripeCustomerId = uAccount.customerId;
//             let transaction = {
//                 fullAmount: parseInt(transactionAmount * 100),
//                 currency: currency,
//                 transferFromAccount: stripeCustomerId,
//                 transferGroup: jobData.jobId
//             };
//             stripeLib.chargeTransaction(transaction, (err, sTransaction) => {
//                 if ( err ) {
//                     winston.error(err);
//                     return cb({ msgCode: 3033 });
//                 }
//                 if ( sTransaction ) {
//                     saveTransaction(userId, null, transactionType, sTransaction, jobData.jobId, (err, paymentDoc) => {
//                         async.forEachSeries(moverIds, (moverId, moverCb) => {
//                             let connectedAccountFilter = { spProfileId: moverId },
//                                 connectedAccountFields = { connectedAccountId: 1 };
//
//                             stripeConnectedAccounts.findOne(connectedAccountFilter, connectedAccountFields).then(lAccount => {
//                                 if ( lAccount ) {
//                                     stripeConnectedAccountId = lAccount.connectedAccountId;
//                                     let spData = jobData.chargesDetails.filter(sp => sp.moverId.equals(moverId)),
//                                         spTransactionData = {
//                                             spAmount: parseInt(spData[ 0 ].moverAmountEarned * 100),
//                                             currency: currency,
//                                             transferToAccount: stripeConnectedAccountId,
//                                             transferGroup: jobData.jobId,
//                                             chargeId: sTransaction.id
//                                         };
//                                     stripeLib.transferAmountTransaction(spTransactionData, (err, tTransaction) => {
//                                         if ( err ) {
//                                             return moverCb({ msgCode: 3034 });
//                                         }
//                                         if ( tTransaction ) {
//                                             saveTransaction(userId, moverId, 'transfer', tTransaction, jobData.jobId, (err, transferDoc) => {
//                                                 moverCb();
//                                             });
//                                         }
//                                     });
//                                 }
//                             });
//                         }, err => {
//                             if ( err ) {
//                                 cb(err);
//                             } else {
//                                 cb(null, sTransaction);
//                             }
//                         });
//                     });
//                 }
//             });
//         } else {
//             return cb({ msgCode: 3033 });
//         }
//     });
// };


// create transaction amount
let createJobAmountTransaction = (userId, spId, transactionType, transactionAmountWithFee, transactionWithoutFee, currency, jobId, cb) => {
    let stripeCustomerId = '',
        stripeConnectedAccountId = '';
    async.parallel([
        getCustomerCb => {
            stripeCustomers.findOne({ userId: userId }, { customerId: 1 }, (err, uAccount) => {
                if (err) {
                    return getCustomerCb({ msgCode: 1911 });
                }
                if (uAccount) {
                    stripeCustomerId = uAccount.customerId;
                    return getCustomerCb();
                } else {
                    getCustomerCb({ msgCode: 1911 });
                }

            }).catch((err) => {
                console.log('err 2', err);
                getCustomerCb({ msgCode: 1911 });
            });
        },
        getConnectedAccountCb => {
            stripeConnectedAccounts.findOne({ spProfileId: spId }, { connectedAccountId: 1 }, (err, lAccount) => {
                if (err) {
                    return getConnectedAccountCb({ msgCode: 1912 });
                }
                if (lAccount) {
                    stripeConnectedAccountId = lAccount.connectedAccountId;
                    return getConnectedAccountCb();
                } else {
                    getConnectedAccountCb({ msgCode: 1912 });
                }
            }).catch((err) => {
                getConnectedAccountCb({ msgCode: 1912 });
            });
        }
    ], err => {
        if (err) {
            return cb(err);
        } else {
            let transaction = {
                fullAmount: transactionAmountWithFee,
                currency: currency,
                transferFromAccount: stripeCustomerId,
                actualTransfer: transactionWithoutFee,
                transferToAccount: stripeConnectedAccountId
            };
            return stripeLib.chargeTransaction(transaction, (err, sTransaction) => {
                if (err) {
                    console.log(err);
                    return cb({ msgCode: 1913 });
                }
                return saveTransaction(userId, spId, transactionType, sTransaction, jobId, (err, paymentDoc) => {
                    if (err) {
                        return cb({ msgCode: 1914 });
                    } else {
                        return cb(null, sTransaction);
                    }
                });
            });
        }
    });

};

let transferAmountFromUserToCompanyAccount = (data, cb) => {
    return stripeLib.transferAmountFromUser(data, (err, charge) => {
        if (err) {
            return cb(err);
        } else {
            return cb(null, charge);
        }
    });
};

// testing method to get transaction detail

let testMethod = (req, res, next) => {
    let tId = req.params.transactionId;

    stripe.charges.retrieve(
        // "ch_1DKLLXDBikXeoLKojw1WR4IO",
        tId,
        (err, charge) => {
            if (err) {
                console.log('--->', err);
            } else {
                console.log('charge', charge);
            }
        }
    );
};

module.exports = {
    // createTransaction,
    createJobAmountTransaction,
    transferAmountFromUserToCompanyAccount,
    testMethod
};