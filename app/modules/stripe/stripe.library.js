/*
    Programmer: Muhammad Raza
    Date: January 26, 2018.
*/

const async = require('async'),
    randomize = require('randomatic'),
    moment = require('moment'),
    stripe = require('stripe')(config.stripe.secretKey),
    fs = require('fs'),
    request = require('request'),
    winston = require('winston'),
    directoryExists = require('directory-exists');

const mongoose = require('mongoose');
const stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts');
const spProfileAccount = mongoose.model('accounts');

let isConnectedAccountExits = (filter, fields) => {
    return stripeConnectedAccounts.findOne(filter, fields).then(stConnected => {
        if (stConnected) {
            return stConnected;
        } else {
            return;
        }
    });
};

let createConnectedAccount = (userId, data, cb) => {
    return stripe.accounts.create(data, (err, cAccount) => {
        if (err) {
            cb(err);
        }

        if (cAccount) {
            updateUserConnectedAccountCollection(userId, cAccount, (err, connectedAccount) => {
                if (err) {
                    cb(err);
                }
                cb(null, connectedAccount);
            });
        }
    });
};

let updateUserConnectedAccountCollection = async (userId, cAccount, cb) => {
    let newAccount = {
        connectedAccountId: cAccount.id,
        accountId: userId,
        type: cAccount.type,
        payoutSchedule: cAccount.payout_schedule,
        verification: cAccount.verification,
        externalAccounts: cAccount.external_accounts.data
    };

    const connectedAccount = new stripeConnectedAccounts(newAccount);
    return connectedAccount.save(err => {
        if (err) {
            return cb(err);
        }
        cb(null, connectedAccount);
    });
};

let addBankAccountToConnectedAccount = (data, cb) => {
    stripe.accounts.createExternalAccount(data.accountId, { external_account: data.bankToken }, (err, bankAccount) => {
        if (err) {
            return cb(err);
        }
        let filter = { connectedAccountId: data.accountId, accountId: data.spProfileId };
        updateConnectedAccountExternalAccounts(filter, bankAccount, (err, data) => {
            if (err) {
                return cb(err);
            }
            return cb(null, data);
        });
    });
};

let updateExternalAccountDefaultForCurrency = (externalAccount, cb) => {
    return stripe.accounts.updateExternalAccount(externalAccount[0].account, externalAccount[0].id, { default_for_currency: true },
        (err, updatedExternalAccount) => {
            if (err) {
                cb(err);
            } else {
                cb(null, updatedExternalAccount);
            }
        });
};

let updateConnectedAccountExternalAccounts = (filter, bankAccount, cb) => {
    return stripeConnectedAccounts.findOne(filter).then(moverConnectedAccount => {
        if (moverConnectedAccount) {
            let oldExternalAccount = moverConnectedAccount.externalAccounts;
            let exAccounts = [];
            bankAccount.default_for_currency = true;
            exAccounts.push(bankAccount);

            let update = {
                $set: { externalAccounts: exAccounts }
            };
            return stripeConnectedAccounts.findOneAndUpdate(filter, update, { new: true }).then(updatedAccount => {
                async.series([
                    (updateMoverAccount) => {
                        let filter = {
                            _id: moverConnectedAccount.accountId
                        };
                        return spProfileAccount.findOneAndUpdate(filter, { 'spData.isPaymentAccountExists': true }, { new: true })
                            .then(accountUpdated => {
                                if (accountUpdated) {
                                    updateMoverAccount();
                                }
                            })
                            .catch(err => {
                                updateMoverAccount(err);
                            });
                    },
                    (updateExternalAccCb) => {
                        return updateExternalAccountDefaultForCurrency(exAccounts, (err, updatedData) => {
                            if (err) {
                                updateExternalAccCb(err);
                            } else {
                                updateExternalAccCb();
                            }
                        });
                    },
                    (deleteExteranlAccCb) => {
                        if (oldExternalAccount.length) {
                            return deleteExternalAccounts(oldExternalAccount, (err, isDeleted) => {
                                if (err) {
                                    deleteExteranlAccCb(err);
                                } else {
                                    deleteExteranlAccCb();
                                }
                            });
                        } else {
                            deleteExteranlAccCb();
                        }
                    }
                ], err => {
                    if (!err) {
                        return cb(null, updatedAccount);
                    }
                });
            });
        }
    });
};

let deleteExternalAccounts = (externalAccount, cb) => {
    return stripe.accounts.deleteExternalAccount(externalAccount[0].account, externalAccount[0].id, (err, cAccount) => {
        if (err) {
            cb(err);
        }
        cb(null, cAccount);
    });
};

let escrowPayment = async data => {
    try {
        let charge = await stripe.charges.create({
            amount: parseInt(data.amount * 100), // Multiplied with 100 because stripe considers it in cents
            currency: data.currency,
            customer: data.customer,
            capture: false
        });

        if (charge.status !== 'succeeded') {
            // req.error = charge.error.message;
            return charge;
        }

        return charge;
    } catch (err) {
        console.log(err);
        return {
            error: {
                message: err && err.raw && err.raw.message ? err.raw.message : 'There was error processing card.'
            }
        };
    }
};

let escrowPaymentV2 = async data => {
    try {
        const paymentIntent = await stripe.paymentIntents.create({
            amount: parseInt(data.amount * 100),
            currency: data.currency,
            customer: data.customer,
            payment_method: data.id,
            off_session: true,
            confirm: true,
            capture_method: 'manual',
            transfer_group: data.orderId.toString()
        });

        return paymentIntent;
    } catch (err) {
        // Error code will be authentication_required if authentication is needed
        console.log('Error code is: ', err);
        return {
            error: {
                message: err && err.raw && err.raw.message ? err.raw.message : 'There was error processing card.'
            }
        };
    }
    // try {
    //     let charge = await stripe.charges.create({
    //         amount: parseInt(data.amount * 100), // Multiplied with 100 because stripe considers it in cents
    //         currency: data.currency,
    //         customer: data.customer,
    //         capture: false
    //     });
    //
    //     if (charge.status !== 'succeeded') {
    //         //req.error = charge.error.message;
    //         return charge;
    //     }
    //
    //     return charge;
    // } catch (err) {
    //     console.log(err);
    //     return {
    //         error: {
    //             message: err && err.raw && err.raw.message ? err.raw.message : 'There was error processing card.'
    //         }
    //     };
    // }
};

let captureTransaction = async (chargeId, amount) => {
    try {
        const charge = await stripe.paymentIntents.capture(chargeId, { amount_to_capture: parseInt(amount * 100) });
        // const charge = await stripe.charges.capture(chargeId, { amount: parseInt(Math.ceil(amount)) });
        if (charge.status !== 'succeeded') {
            return null;
        }
        return charge;
    } catch (err) {
        return null;
    }
};

let cancelTransaction = async (chargeId) => {
    try {
        const cancelCharge = await stripe.paymentIntents.cancel(chargeId);

        if (cancelCharge.status !== 'canceled') {
            return null;
        }
        return cancelCharge;
    } catch (err) {
        return null;
    }
};

let generateBankAccountToken = async (data) => {
    // return stripe.tokens.create({
    //     bank_account: {
    //         country: data.country,
    //         currency: data.currency,
    //         account_holder_name: data.name,
    //         account_holder_type: 'individual',
    //         routing_number: data.routing,
    //         account_number: data.accountNumber
    //     }
    // }).then(token => {
    //     return token;
    // });
    let token = await stripe.tokens.create({
        bank_account: {
            country: data.country,
            currency: data.currency,
            account_holder_name: data.name,
            account_holder_type: 'individual',
            routing_number: data.routing,
            account_number: data.accountNumber
        }
    });
    return token;
};

// let chargeTransaction = (data, cb) => {
//     return stripe.charges.create({
//         amount: data.fullAmount,
//         currency: data.currency,
//         customer: data.transferFromAccount,
//         transfer_group: data.tranferGroup
//     }).then(charge => {
//         cb(null, charge);
//     }).catch(err => {
//         return cb(err);
//     });
// };

let chargeTransaction = (data, cb) => {
    return stripe.charges.create({
        amount: data.fullAmount,
        currency: data.currency,
        customer: data.transferFromAccount,
        destination: {
            amount: data.actualTransfer,
            account: data.transferToAccount,
        },
    }).then(charge => {
        console.log('---->', charge);
        return cb(null, charge);
    }).catch(err => {
        return cb(err);
    });
};


let transferAmountTransaction = (data, cb) => {
    return stripe.transfers.create({
        amount: data.spAmount,
        currency: data.currency,
        source_transaction: data.chargeId,
        destination: data.transferToAccount,
    }).then(transfer => {
        cb(null, transfer);
    }).catch(err => {
        return cb(err);
    });
};

let uploadFileToStripe = (data, cb) => {

    directoryExists('temp', (result) => {
        // returns boolean
        if (result) {
            let timestamp = moment().unix() + '-' + randomize('a', 3);
            var remoteFile = fs.createWriteStream('temp/' + timestamp + '.png');
            request.get(data.filePath).on('response', (response) => {
                response.pipe(remoteFile)
                    .on('close', () => {
                        var fp = fs.readFileSync('temp/' + timestamp + '.png');
                        stripe.files.create({
                            purpose: data.purpose,
                            file: {
                                data: fp,
                                name: data.filename,
                                type: 'application/octet-stream'
                            }
                        }, (err, fileObject) => {
                            // asynchronously called
                            if (err) {
                                winston.error(err);
                                cb({ msgCode: 1911 });
                            }
                            cb(null, fileObject);
                            fs.unlinkSync('temp/' + timestamp + '.png');
                        });
                    });
            });
        } else {
            return fs.mkdir('temp', (err) => {
                if (err) {
                    winston.error(err);
                    // return cb(err);
                }

                let timestamp = moment().unix() + '-' + randomize('a', 3);

                var remoteFile = fs.createWriteStream('temp/' + timestamp + '.png');

                request.get(data.filePath).on('response', (response) => {

                    response.pipe(remoteFile)
                        .on('close', () => {

                            var fp = fs.readFileSync('temp/' + timestamp + '.png');

                            stripe.files.create({
                                purpose: data.purpose,
                                file: {
                                    data: fp,
                                    name: data.filename,
                                    type: 'application/octet-stream'
                                }
                            }, (err, fileObject) => {
                                // asynchronously called
                                if (err) {
                                    winston.error(err);
                                    cb({ msgCode: 1911 });
                                }
                                cb(null, fileObject);
                                fs.unlinkSync('temp/' + timestamp + '.png');
                            });
                        });
                });
            });
        }
    });
};

let attachedVerificationDocTo = (data, cb) => {
    return stripe.accounts.update(data.connectedAccountId, { legal_entity: { verification: { document: data.fileId } } }).then((acct) => {
        cb(null, acct);
    }).catch((err) => {
        cb({ msgCode: 1912 });
    });
};

let updateConnectedAccount = (connectedAccountId, updatedFields, cb) => {
    return stripe.accounts.update(connectedAccountId, updatedFields, (err, updatedAccounts) => {
        if (err) {
            cb(err);
        }
        if (updatedAccounts) {
            cb(null, updatedAccounts);
        }
    });
};

let transferAmountFromUser = (data, cb) => {
    let promise = new Promise((resolve, reject) => {
        stripe.charges.create({
            amount: data.fullAmount,
            currency: data.currency,
            customer: data.transferFromAccount
        }).then(charge => {
            resolve(charge);
        }).catch(err => {
            reject(err);
        });
    });
    promise.then(charge => {
        return cb(null, charge);
    }).catch(err => {
        return cb(err);
    });
};

let transferAmountToSP = async data => {
    try {
        let obj = {
            amount: parseInt(data.amount * 100),
            currency: data.currency,
            destination: data.destination,
            transfer_group: data.orderId.toString()
        };

        if (data.sourceTransaction) {
            obj.source_transaction = data.sourceTransaction;
        }

        let transfer = await stripe.transfers.create(obj);

        return transfer;

    } catch (err) {
        console.log(err);
        return null;
    }
};


module.exports = {
    createConnectedAccount,
    isConnectedAccountExits,
    addBankAccountToConnectedAccount,
    generateBankAccountToken,
    chargeTransaction,
    transferAmountTransaction,
    uploadFileToStripe,
    attachedVerificationDocTo,
    updateConnectedAccount,
    transferAmountFromUser,
    transferAmountToSP,
    escrowPayment,
    captureTransaction,
    escrowPaymentV2,
    cancelTransaction
};
