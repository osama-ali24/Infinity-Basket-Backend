/**
 * Created by Bilal on 1/19/2018.
 */
// const _ = require('lodash');
const asyncLib = require('async');
// const moment = require('moment');

const mongoose = require('mongoose');
const user = mongoose.model('accounts');
const orders = mongoose.model('orders');
const responseModule = require('../../../../config/response');
// const logger = require('../../logger/controller/logging.controller');


let getAnalytics = (req, res, next) => {
    let analytics = {
        users: 0,
        drivers: 0,
        jobs: 0,
        jobsCompleted: 0,
        appEarnings: 0,
        driverEarnings: 0,
        totalMerchants: 0,
        merchantEarnings: 0,
        totalAmount: 0
    };
    asyncLib.parallel([
            (userCb) => {
                user.count({ isUser: true }).then((totalUsers) => {
                    if (totalUsers) {
                        analytics.users = totalUsers;
                    } else {
                        analytics.users = 0;
                    }
                    userCb();
                }).catch((err) => {
                    return userCb({ msgCode: 60001 });
                });
            },
            (riderCb) => {
                user.count({ isSP: true }).then((totalHelper) => {
                    if (totalHelper) {
                        analytics.drivers = totalHelper;
                    } else {
                        analytics.drivers = 0;
                    }
                    riderCb();
                }).catch((err) => {
                    return riderCb({ msgCode: 60002 });
                });
            },
            (merchantCb) => {
                user.count({ isMerchant: true }).then((totalMerchant) => {
                    if (totalMerchant) {
                        analytics.totalMerchants = totalMerchant;
                    } else {
                        analytics.totalMerchants = 0;
                    }
                    merchantCb();
                }).catch((err) => {
                    return merchantCb({ msgCode: 60003 });
                });
            },
            (jobCompletedCb) => {
                orders.count({ status: { $in : [7 , 15]} }).then((completedJobs) => {
                    if (completedJobs) {
                        analytics.jobsCompleted = completedJobs;
                    } else {
                        analytics.jobsCompleted = 0;
                    }
                    jobCompletedCb();
                }).catch((err) => {
                    return jobCompletedCb({ msgCode: 60004 });
                });
            },
            (jobCb) => {
                orders.count({ status: { $nin: [0] } }).then((totalJobs) => {
                    if (totalJobs) {
                        analytics.jobs = totalJobs;
                    } else {
                        analytics.jobs = 0;
                    }
                    jobCb();
                }).catch((err) => {
                    return jobCb({ msgCode: 60005 });
                });
            },
            (totalAmountCb) => {
                orders.aggregate([
                    { $match: { status : {$in : [7 , 15]} }},
                    {
                        $group: {
                            _id: null,
                            totalAmount: { $sum: '$amounts.totalAmount' },
                        }
                    }
                ]).then((merchantEarnings) => {
                    if (merchantEarnings.length > 0) {
                        analytics.totalAmount = merchantEarnings[0].totalAmount;
                    } else {
                        analytics.totalAmount = 0;
                    }
                    totalAmountCb();
                }).catch((err) => {
                    console.log(err);
                    return totalAmountCb({ msgCode: 60006 });
                });
            },
            (earningCb) => {
                orders.aggregate([
                    { $match: { status : {$in : [7 , 15]} }},
                    {
                        $group: {
                            _id: null,
                            earning: { $sum: '$amounts.appChargesAmount' },
                        }
                    }
                ]).then((jobsEarning) => {
                    if (jobsEarning.length > 0) {
                        analytics.appEarnings = jobsEarning[0].earning;
                    } else {
                        analytics.appEarnings = 0;
                    }
                    earningCb();
                }).catch((err) => {
                    return earningCb({ msgCode: 60007 });
                });
            },
            (riderEarningCb) => {
                orders.aggregate([
                    { $match: { status: 7 } },
                    {
                        $group: {
                            _id: null,
                            driverEarnings: { $sum: '$amounts.deliveryAmount' },
                        }
                    }
                ]).then((jobsEarning) => {
                    if (jobsEarning.length > 0) {
                        analytics.driverEarnings = jobsEarning[0].driverEarnings;
                    } else {
                        analytics.driverEarnings = 0;
                    }
                    riderEarningCb();
                }).catch((err) => {
                    return riderEarningCb({ msgCode: 60008 });
                });
            },
            (merchantEarningCb) => {
                orders.aggregate([
                    { $match: { status: 7 } },
                    {
                        $group: {
                            _id: null,
                            merchantsEarning: { $sum: '$amounts.orderAmount' },
                        }
                    }
                ]).then((merchantEarnings) => {
                    if (merchantEarnings.length > 0) {
                        analytics.merchantEarnings = merchantEarnings[0].merchantsEarning;
                    } else {
                        analytics.merchantEarnings = 0;
                    }
                    merchantEarningCb();
                }).catch((err) => {
                    return merchantEarningCb({ msgCode: 60009 });
                });
            },

        ],
        (err) => {
            if (err) {
                return next(err);
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Analytics fetched successfully.',
                    data: { analytics: analytics }
                });
            }
        });
};


module.exports = {
    getAnalytics
};
