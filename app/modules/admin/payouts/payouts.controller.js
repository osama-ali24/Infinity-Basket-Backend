/**
 * Created by Majid on 4/25/2018.
 */
const responseModule = require('../../../../config/response'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    // winston = require('winston'),
    moment = require('moment'),
    // asyncLib = require('async'),
    orders = mongoose.model('orders'),
    banks = mongoose.model('banks'),
    logger = require('../../logger/controller/logging.controller');


let getAllPayouts = (req, res, next) => {
    const weekNumber = parseInt(req.body.weekNumber),
        weekYear = parseInt(req.body.weekYear) || moment().isoWeekYear(),
        // offset = parseInt(_.trim(req.params.offset)) || 0,
        // limit = parseInt(_.trim(req.params.limit)) || 10,
        status = _.trim(req.body.status);

        console.log(weekNumber, weekYear);

    const selectedWeekStart = moment([weekYear + 1]).isoWeek(weekNumber - 1).startOf('isoWeek').unix(),
        selectedWeekEnd = moment([weekYear + 1]).isoWeek(weekNumber - 1).endOf('isoWeek').unix();

    // Adding seven days
    // selectedWeekEnd = selectedWeekEnd + 604800;

    let payoutType = '';
    let matchFilter = {};
    let lookupFilter = {};
    let selectRecord = {};
    if (status == 'sp') {
        console.log(selectedWeekStart, selectedWeekEnd);
        payoutType = 'spId';
        matchFilter = {
            status: 7,
            'orderDateTimes.endTime': { $gte: selectedWeekStart, $lte: selectedWeekEnd },
            spId: { $ne: null }
        };
        lookupFilter = {
            'accountDetail.spData.isAdminVerified': true,
            'accountDetail.spData.isAdminRejected': false,
            'accountDetail.spData.isBlocked': false,
        };
        selectRecord = {
            phoneNumber: '$accountDetail.spData.phoneNumber',
            name: { $concat: ['$accountDetail.spData.firstName', ' ', '$accountDetail.spData.lastName'] },
            accountNumber: '$accountDetail.spData.bankInfo.accountNumber',
            accountTitle: '$accountDetail.spData.bankInfo.accountTitle',
            bankId: '$accountDetail.spData.bankId',
        };
    } else if (status == 'merchant') {
        payoutType = 'merchantId';
        matchFilter = {
            status: 7,
            'orderDateTimes.endTime': { $gte: selectedWeekStart, $lte: selectedWeekEnd },
            merchantId: { $ne: null }
        };
        lookupFilter = {
            'accountDetail.merchantData.isAdminVerified': true,
            'accountDetail.merchantData.isAdminRejected': false,
            'accountDetail.merchantData.isBlocked': false,
        };
        selectRecord = {
            phoneNumber: '$accountDetail.merchantData.phoneNumber',
            name: '$accountDetail.merchantData.name',
            accountNumber: '$accountDetail.merchantData.bankInfo.accountNumber',
            accountTitle: '$accountDetail.merchantData.bankInfo.accountTitle',
            bankId: '$accountDetail.merchantData.bankId',
        };
    }

    return orders.aggregate([{
        $match: matchFilter
    },
    {
        $lookup: {
            from: 'accounts',
            localField: payoutType,
            foreignField: '_id',
            as: 'accountDetail'
        }
    },
    {
        $unwind: '$accountDetail'
    },
    {
        $match: lookupFilter
    },
    {
        $group: {
            _id: '$accountDetail._id',
            accountDetail: {
                $first: '$$ROOT.accountDetail'
            },
            orderAmount: {
                $sum: '$amounts.orderAmount'
            },
            merchantAmount: {
                $sum: '$amounts.appChargesAmount'
            },
            spAmount: {
                $sum: '$amounts.deliveryAmount'
            },
            orderTransaction: {
                $first: '$orderTransaction'
            }
        }
    },
    {
        $project: {
            email: '$accountDetail.email',
            accountDetail: selectRecord,
            paymentMethod: '$paymentMethod',
            orderAmount: '$orderAmount',
            merchantAmount: '$merchantAmount',
            spAmount: '$spAmount',
            transactionDetail: '$orderTransaction'
        }
    }
    ]).then(payouts => {

        if (status == 'merchant') {
            payouts.forEach(function (element) {

                if (element.merchantAmount) {
                    element.merchantAmount = element.orderAmount - element.merchantAmount;
                    element.payable = element.merchantAmount;
                    element.startWeek = selectedWeekStart;
                    element.endWeek = selectedWeekEnd;
                }
            });
        } else if (status == 'sp') {
            payouts.forEach(function (element) {
                if (element.spAmount) {
                    element.payable = element.spAmount;
                    element.startWeek = selectedWeekStart;
                    element.endWeek = selectedWeekEnd;
                }
            });
        }
        responseModule.successResponse(res, {
            success: 1,
            message: 'Payouts fetched successfully.',
            data: {
                payouts: payouts
            }
        });
    }).catch(err => {
        logger.createLog('error', 'high', req.user.email + ' tried to fetch merchantData but failed', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11118 });
    });

};

let getWeeks = (req, res, next) => {
    let weekYear = req.query.weekYear || moment().year();
    let weeks = [];
    let startDate = moment(new Date(weekYear, 0, 1)).isoWeekday(1);

    let today = ' ';
    today = moment().isoWeekday(7);
    while (startDate.isBefore(today)) {
        let startDateWeek = startDate.isoWeekday(1).format('DD-MM-YYYY');
        let endDateWeek = startDate.isoWeekday(7).format('DD-MM-YYYY');
        startDate.add(7, 'days');
        weeks.push([startDateWeek, endDateWeek]);
    }


    if (weeks) {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Week list fetched successfully.',
            data: {
                weeks: weeks
            }
        });
    } else {
        throw { msgCode: 11116 };
    }
};

let getPayoutDetails = (req, res, next) => {
    const startWeek = parseInt(req.body.startWeek),
        endWeek = parseInt(req.body.endWeek),
        userId = (req.body.userId),
        bankId = (req.body.bankId),
        status = _.trim(req.body.userType);


    let payoutType = '';
    let matchFilter = {};
    let lookupFilter = {};
    let selectRecord = {};
    let totalOrderAmount = 0;
    let totalVATAmount = 0;
    let totalPayable = 0;
    let totalAppCharges = 0;
    let payoutData = {};

    console.log('weeksss==', startWeek, endWeek);
    if (status == 'sp') {
        payoutType = 'spId';
        matchFilter = {
            status: { $in: [7, 15] },
            'orderDateTimes.endTime': { $gte: startWeek, $lte: endWeek },
            spId: mongoose.Types.ObjectId(userId)
        };
        lookupFilter = {
            'accountDetail.spData.isAdminVerified': true,
            'accountDetail.spData.isAdminRejected': false,
            'accountDetail.spData.isBlocked': false,
        };
        selectRecord = {
            phoneNumber: '$accountDetail.spData.phoneNumber',
            name: { $concat: ['$accountDetail.spData.firstName', ' ', '$accountDetail.spData.lastName'] },
            bankId: '$accountDetail.spData.bankId',
        };
    } else if (status == 'merchant') {
        payoutType = 'merchantId';
        matchFilter = {
            status: { $in: [7, 15] },
            $or: [ { 'orderDateTimes.endTime': { $gte: startWeek, $lte: endWeek } }, { 'orderDateTimes.orderDate': { $gte: startWeek, $lte: endWeek } } ],
            merchantId: mongoose.Types.ObjectId(userId)
        };
        lookupFilter = {
            'accountDetail.merchantData.isAdminVerified': true,
            'accountDetail.merchantData.isAdminRejected': false,
            'accountDetail.merchantData.isBlocked': false,
        };
        selectRecord = {
            phoneNumber: '$accountDetail.merchantData.phoneNumber',
            name: '$accountDetail.merchantData.name',
            name: '$accountDetail.merchantData.name',
            bankId: '$accountDetail.merchantData.bankId',
        };
    }

    return orders.aggregate([{
        $match: matchFilter
    },
    {
        $lookup: {
            from: 'accounts',
            localField: payoutType,
            foreignField: '_id',
            as: 'accountDetail'
        }
    },
    {
        $unwind: '$accountDetail'
    },
    {
        $match: lookupFilter
    },
    {
        $project: {
            email: '$accountDetail.email',
            accountDetail: selectRecord,
            earnings: '$$ROOT.amounts',
            orderId: '$$ROOT.orderId',
            orderDate: '$$ROOT.orderDateTimes.orderDate',
            paymentMethod: '$$ROOT.paymentMethod',

        }
    }
    ]).then(payouts => {
        if (status == 'merchant') {
            payouts.forEach(function (element) {
                /* if (element.earnings.orderAmount) {
                    element.earnings.payable = element.earnings.orderAmount - element.earnings.appChargesAmount;
                }*/
                totalAppCharges = totalAppCharges + (element.earnings.appChargesAmount);
                totalPayable = totalPayable + (element.earnings.orderAmount - element.earnings.appChargesAmount);
                totalOrderAmount = totalOrderAmount + element.earnings.orderAmount;
                totalVATAmount = totalVATAmount + element.earnings.vatCharges;
            });
        } else if (status == 'sp') {
            payouts.forEach(function (element) {
                if (element.earnings.deliveryAppChargesAmount) {
                    element.earnings.appChargesAmount = element.earnings.appChargesAmount + element.earnings.deliveryAppChargesAmount;
                }
                element.paymentMethod = element && element.paymentMethod || 1;

                totalAppCharges = totalAppCharges + (element.earnings.appChargesAmount);
                totalPayable = totalPayable + element.earnings.deliveryAmount;
                totalOrderAmount = totalOrderAmount + element.earnings.orderAmount;
                totalVATAmount = totalVATAmount + element.earnings.vatCharges;
            });
        }

        payoutData = payouts;
        if (bankId) {
            return banks.findOne({ _id: bankId, isArchive: false });
        } else {
            return null;
        }
    }).then(bankFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Payouts fetched successfully.',
            data: {
                payouts: payoutData,
                bankName: bankFound,
                totalAppCharges: totalAppCharges,
                totalPayable: totalPayable,
                totalOrderAmount: totalOrderAmount,
                totalVATAmount
            }
        });
    }).catch(err => {
        console.log(err);
        logger.createLog('error', 'high', req.user.email + ' tried to fetch merchantData but failed', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11118 });
    });
};

let payPayout = (req, res, next) => {

    const startWeek = parseInt(req.body.startWeek),
        endWeek = parseInt(req.body.endWeek),
        userId = (req.body.userId),
        transactionDate = (req.body.transactionDate),
        status = _.trim(req.body.userType);

    if (status == 'sp') {
        return orders.updateMany({
            status: 7,
            'orderDateTimes.endTime': { $gte: startWeek, $lte: endWeek },
            spId: mongoose.Types.ObjectId(userId)
        }, { 'orderTransaction.status': true, 'orderTransaction.transactionDate': transactionDate })
            .then(updated => {
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Payout paid successfully.',
                    data: {}
                });
            }).catch(err => {
                throw { msgCode: 11124 };
            });
    } else if (status == 'merchant') {
        return orders.updateMany({
            status: 7,
            'orderDateTimes.endTime': { $gte: startWeek, $lte: endWeek },
            merchantId: mongoose.Types.ObjectId(userId)
        }, { 'orderTransaction.status': true, 'orderTransaction.transactionDate': transactionDate })
            .then(updated => {
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Payout paid successfully.',
                    data: {}
                });
            }).catch(err => {
                throw { msgCode: 11124 };
            });
    }

};


module.exports = {
    getAllPayouts,
    getWeeks,
    getPayoutDetails,
    payPayout
};