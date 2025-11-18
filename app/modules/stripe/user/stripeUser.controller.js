/*
    Programmer: Muhammad Raza
    Date: January 16, 2018.
*/

'use strict';
const common = require('../../globals/global.library'),
    logController = require('../../logger/controller/logging.controller'),
    responseModule = require('../../../../config/response'),

    winston = require('winston'),
    _ = require('lodash'),
    stripe = require('stripe')(config.stripe.secretKey),
    mongoose = require('mongoose'),
    accounts = mongoose.model('accounts'),
    stripeCustomers = mongoose.model('stripeCustomers');

let stripeCustomer = (req, res, next) => {
    if (req.isCustomerExists) {
        logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' fetched stripe account successfully', req.user.userType, req.user._id, {}, req.clientIp);

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Customer fetched successfully.',
            data: {
                customer: req.stripeCustomer
            }
        });
    } else {
        stripe.customers.create({email: req.user.email}, (err, stripeCustomer) => {
            if (err) {
                winston.err(err);
                return next({msgCode: 1901});
            }

            if (stripeCustomer) {
                let newCustomer = {
                    customerId: stripeCustomer.id,
                    userId: req.user._id,
                    cards: [],
                    default_source: stripeCustomer.default_source,
                };

                const customer = new stripeCustomers(newCustomer);
                customer.save(err => {
                    if (err) {
                        return next({msgCode: 1901});
                    }

                    logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' created stripe account successfully', req.user.userType, req.user._id, {}, req.clientIp);
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Customer created successfully.',
                        data: {
                            customer: customer
                        }
                    });
                });
            }
        }).catch(err => {
            logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to create stripe account but failed.', req.user.userType, req.user._id, {}, req.clientIp);
            return next({msgCode: 1901});
        });
    }
};

let createStripeCustomer = (req, res, next) => {
    if (req.isCustomerExists) {
        console.log(4);
        logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' fetched stripe account successfully', req.user.userType, req.user._id, {}, req.clientIp);
        return next();
    } else {
        console.log(5);
        stripe.customers.create({email: req.user.email}, (err, stripeCustomer) => {
            if (err) {
                winston.err(err);
                return next({msgCode: 1901});
            }

            if (stripeCustomer) {
                let newCustomer = {
                    customerId: stripeCustomer.id,
                    userId: req.user._id,
                    cards: [],
                    default_source: stripeCustomer.default_source,
                };

                const customer = new stripeCustomers(newCustomer);
                customer.save(err => {
                    if (err) {
                        return next({msgCode: 1901});
                    }
                    req.isCustomerExists = true;
                    req.stripeCustomer = customer;
                    return next();
                });
            } else {
                console.log(7)
            }
        }).catch(err => {
            logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to create stripe account but failed.', req.user.userType, req.user._id, {}, req.clientIp);
            return next({msgCode: 1901});
        });
    }
};

let addNewPaymentCardV2 = async (req, res, next) => {
    if (req.isCustomerExists) {
        const paymentMethods = await stripe.paymentMethods.retrieve(
            req.body.paymentMethodID
        );

        let filter = {
            customerId: req.stripeCustomer.customerId,
            userId: req.stripeCustomer.userId
        };

        let newCard = {
            cardId: paymentMethods.id,
            brand: paymentMethods.card.brand,
            expMonth: paymentMethods.card.exp_month,
            expYear: paymentMethods.card.exp_year,
            lastFour: paymentMethods.card.last4,
            isDefault: true,
            legacy: false
        };

        req.stripeCustomer.cards.forEach(card => {
            card.isDefault = false;
        });

        req.stripeCustomer.cards.push(newCard);

        let update = {
            $set: {
                default_source: paymentMethods.id,
                cards: req.stripeCustomer.cards
            }
        };

        stripeCustomers.findOneAndUpdate(filter, update, {new: true}, (err, stCust) => {
            if (err) {
                return next({msgCode: 1903});
            } else {
                let filter = {_id: req.user._id},
                    postalCode = req.body.address ? _.trim(req.body.postalCode) : '',
                    address = req.body.address ? _.trim(req.body.address) : '';

                accounts.findOneAndUpdate(filter, {
                    $set: {
                        'userData.isPaymentAccountExists': true,
                        'userData.isStripeCustomer': true,
                        'userData.userCardData.postalCode': postalCode,
                        'userData.userCardData.address': address
                    }
                }, {new: true}).then((userAccount) => {
                    logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' added stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'Customer card saved successfully.',
                        data: {
                            customer: stCust
                        }
                    });
                }).catch(err => {
                    winston.error(err);
                    return next({msgCode: 1905});
                });
            }
        });


    } else {
        return responseModule.successResponse(res, {
            success: 0,
            message: 'User stripe account not exists.',
            data: {}
        });
    }
}

let addNewPaymentCard = (req, res, next) => {
    if (req.isCustomerExists) {
        stripe.customers.createSource(req.stripeCustomer.customerId, {source: req.body.token}, (err, card) => {
            if (err) {
                winston.error(err);
                if (err.message) {
                    return responseModule.errorResponse(res, err.message);
                } else {
                    return next({msgCode: 1902});
                }
            }
            if (card) {
                if (req.stripeCustomer.default_source === null) {
                    stripe.customers.update(req.stripeCustomer.customerId, {default_source: card.id}, (err, customer) => {
                        if (err) {
                            if (err.message) {
                                return responseModule.errorResponse(res, err.message);
                            } else {
                                return next({msgCode: 1903});
                            }
                        }
                        if (customer) {
                            let filter = {
                                customerId: req.stripeCustomer.customerId,
                                userId: req.stripeCustomer.userId
                            };
                            let newCard = {
                                cardId: card.id,
                                brand: card.brand,
                                expMonth: card.exp_month,
                                expYear: card.exp_year,
                                lastFour: card.last4,
                                isDefault: true,
                                paymentMethodID: req.body.paymentMethodID
                            };
                            req.stripeCustomer.cards.push(newCard);
                            let update = {
                                $set: {
                                    default_source: card.id,
                                    cards: req.stripeCustomer.cards
                                }
                            };
                            stripeCustomers.findOneAndUpdate(filter, update, {new: true}, (err, stCust) => {
                                if (err) {
                                    return next({msgCode: 1903});
                                } else {
                                    let filter = {_id: req.user._id},
                                        postalCode = req.body.address ? _.trim(req.body.postalCode) : '',
                                        address = req.body.address ? _.trim(req.body.address) : '';

                                    accounts.findOneAndUpdate(filter, {
                                        $set: {
                                            'userData.isPaymentAccountExists': true,
                                            'userData.isStripeCustomer': true,
                                            'userData.userCardData.postalCode': postalCode,
                                            'userData.userCardData.address': address
                                        }
                                    }, {new: true}).then((userAccount) => {
                                        logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' added stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                                        return responseModule.successResponse(res, {
                                            success: 1,
                                            message: 'Customer card saved successfully.',
                                            data: {
                                                customer: stCust
                                            }
                                        });
                                    }).catch(err => {
                                        winston.error(err);
                                        return next({msgCode: 1905});
                                    });
                                }
                            });
                        }
                    }).catch(err => {
                        winston.error(err);
                        logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to add stripe card but failed.', req.user.userType, req.user._id, {}, req.clientIp);
                        return next({msgCode: 1903});
                    });
                } else {
                    let filter = {customerId: req.stripeCustomer.customerId, userId: req.stripeCustomer.userId};
                    let newCard = {
                        cardId: card.id,
                        brand: card.brand,
                        expMonth: card.exp_month,
                        expYear: card.exp_year,
                        lastFour: card.last4,
                        isDefault: true, // ADD THIS LINE LATER,
                        paymentMethodID: req.body.paymentMethodID
                    };

                    req.stripeCustomer.cards.map(elem => {
                        if (elem.isDefault == true) {
                            console.log(elem);
                            elem.isDefault = false;
                        }
                    });


                    req.stripeCustomer.cards.push(newCard);


                    let update = {$set: {default_source: card.id, cards: req.stripeCustomer.cards}};
                    // below comment line
                    stripeCustomers.findOneAndUpdate(filter, update, {new: true}, (err, stCust) => {
                        if (err) {
                            return next({msgCode: 1903});
                        } else {
                            // code end here
                            let filter = {_id: req.user._id};
                            accounts.findOneAndUpdate(filter, {
                                $set: {
                                    'userData.isPaymentAccountExists': true,
                                    'userData.isStripeCustomer': true
                                }
                            }, {new: true}).then((userAccount) => {
                                logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' added stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                                return responseModule.successResponse(res, {
                                    success: 1,
                                    message: 'Customer card saved successfully.',
                                    data: {
                                        customer: stCust
                                    }
                                });
                            }).catch(err => {
                                winston.error(err);
                                return next({msgCode: 1905});
                            });
                        }
                    });
                }
            }
        });
    } else {
        return responseModule.successResponse(res, {
            success: 0,
            message: 'User stripe account not exists.',
            data: {}
        });
    }
};

let updateDefaultPaymentCard = (req, res, next) => {
    let oldDefaultCard = req.stripeCustomer.default_source;

    stripe.customers.update(req.stripeCustomer.customerId, {default_source: req.body.cardId}, (err, customer) => {
        if (err) {
            return next({msgCode: 1903});
        }
        if (customer) {
            let filter = {
                customerId: req.stripeCustomer.customerId,
                userId: req.stripeCustomer.userId
            };
            let update = {
                $set: {
                    default_source: req.body.cardId,
                }
            };
            stripeCustomers.findOneAndUpdate(filter, update, {new: true}, (err, stCust) => {
                if (err) {
                    logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to update default stripe card but failed.', req.user.userType, req.user._id, {}, req.clientIp);
                    return next({msgCode: 1903});
                } else {
                    stripeCustomers.findOneAndUpdate({
                        _id: stCust._id,
                        'cards.cardId': oldDefaultCard
                    }, {$set: {'cards.$.isDefault': false}}, {new: true})
                        .then(updatedStrUser => {
                            stripeCustomers.findOneAndUpdate({
                                _id: stCust._id,
                                'cards.cardId': req.body.cardId
                            }, {$set: {'cards.$.isDefault': true}}, {new: true})
                                .then(updatedUser => {
                                    logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' updated default stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                                    return responseModule.successResponse(res, {
                                        success: 1,
                                        message: 'User stripe account updated successfully.',
                                        data: {customer: updatedUser}
                                    });
                                });
                        });
                }
            });
        }
    });
};

let deletePaymentCard = (req, res, next) => {
    if (req.body.cardId === req.stripeCustomer.default_source) {
        return next({msgCode: 1909});
    } else {
        stripe.customers.deleteSource(req.stripeCustomer.customerId, req.body.cardId, (err, card) => {
            if (err) {
                return next({msgCode: 1909});
            }
            if (card) {
                let updatedCards = [];
                req.stripeCustomer.cards.forEach(card => {
                    if (card.cardId !== req.body.cardId) {
                        updatedCards.push(card);
                    }
                });

                req.stripeCustomer.cards = updatedCards;
                let filter = {customerId: req.stripeCustomer.customerId, userId: req.stripeCustomer.userId};
                let updated = {$set: {cards: req.stripeCustomer.cards}};
                stripeCustomers.findOneAndUpdate(filter, updated, {new: true}, (err, stCust) => {
                    if (err) {
                        logController.createLog('error', 'high', req.user.firstName + ' ' + req.user.lastName + ' tried to delete stripe card but failed.', req.user.userType, req.user._id, {}, req.clientIp);
                        return next({msgCode: 1903});
                    } else {
                        logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' deleted stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: 'User stripe card deleted successfully.',
                            data: {customer: stCust}
                        });
                    }
                });
            }
        });
    }
};

let getCardToken = (req, res, next) => {
    stripe.tokens.create({
        card: {
            'number': '4242424242424242',
            'exp_month': 12,
            'exp_year': 2021,
            'cvc': '321'
        }
    }, (err, token) => {
        if (err) {
            winston.error(err);
            return next({msgCode: 1906});
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'User stripe account token fetched successfully.',
            data: {token: token}
        });
    });
};

let paymentIntent = async (req, res, next) => {
    try {
        console.log(9)
        const setupIntent = await stripe.setupIntents.create({
            customer: req.stripeCustomer.customerId,
        });

        const clientSecret = setupIntent.client_secret;

        console.log(clientSecret)

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Customer setup successfully.',
            data: {clientSecret}
        });


    } catch (err) {
        console.log(err);
    }

}

let updateDefaultPaymentCardV2 = (req, res, next) => {
    stripeCustomers.findOneAndUpdate({
        customerId: req.stripeCustomer.customerId,
        'cards.isDefault': true
    }, { $set: { 'cards.$.isDefault': false } }, { new: true })
        .then(updatedStrUser => {
            stripeCustomers.findOneAndUpdate({
                customerId: req.stripeCustomer.customerId,
                'cards.cardId': req.body.cardId
            }, { $set: { 'cards.$.isDefault': true, 'default_source': req.body.cardId } }, { new: true })
                .then(updatedUser => {
                    console.log(updatedUser);
                    logController.createLog('info', 'normal', req.user.firstName + ' ' + req.user.lastName + ' updated default stripe card successfully', req.user.userType, req.user._id, {}, req.clientIp);

                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'User stripe account updated successfully.',
                        data: { customer: updatedUser }
                    });
                });
        });
};

let deletePaymentCardV2 = async (req, res, next) => {
    let checkDefaultCard = false;

    if (req.stripeCustomer && req.stripeCustomer.cards && req.stripeCustomer.cards.length) {
        let isDefaultCard = req.stripeCustomer.cards.find(data => { return data.cardId.toString() === req.body.cardId.toString() });

        if (isDefaultCard) {
            checkDefaultCard = isDefaultCard.isDefault || false;
        }
    }
    // if (req.body.cardId === req.stripeCustomer.default_source) {
    //     return next({msgCode: 1909});
    if (checkDefaultCard) {
        return next({msgCode: 1909});
    } else {
        const paymentMethod = await stripe.paymentMethods.detach(
            req.body.cardId
        );

        await stripeCustomers.update({
            customerId: req.stripeCustomer.customerId,
        }, {$pull: {'cards': {cardId: req.body.cardId}}});


        return responseModule.successResponse(res, {
            success: 1,
            message: 'User stripe card deleted successfully.',
            data: {customer:  req.stripeCustomer.customerId}
        });
    }
};

module.exports = {
    getCardToken,
    stripeCustomer,
    createStripeCustomer,
    addNewPaymentCard,
    deletePaymentCard,
    updateDefaultPaymentCard,
    paymentIntent,
    addNewPaymentCardV2,
    updateDefaultPaymentCardV2,
    deletePaymentCardV2
};
