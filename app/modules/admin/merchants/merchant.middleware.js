/**
 * Created by Bilal on 1/16/2018.
 */

const winston = require('winston'),
    moment = require('moment');
let spStatuses = [ 'new', 'rejected', 'active' ];
let spUpdateStatuses = [ 'accept', 'reject', 'block', 'unblock', 'percentage' ];

let getAllMerchantParams = (req, res, next) => {


    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    return next();

};

let updateMerchantStatusParams = (req, res, next) => {
    req.assert('spId', 3313).notEmpty();
    req.assert('status', 3300).notEmpty();

    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    let check = spUpdateStatuses.indexOf(req.body.status);
    if ( check < 0 ) {
        throw { msgCode: 3301 };
    }
    return next();
};
let getMerchantReportsParam = (req, res, next) => {
    req.assert('spId', 3306).notEmpty();
    req.assert('startDate', 3307).notEmpty();
    req.assert('endDate', 3308).notEmpty();
    let startDate = req.body.startDate,
        endDate = req.body.endDate;
    /*let startDate = moment.utc(startTime).unix();
    let endDate = moment.utc(endTime).unix() + 86400;
    req.startDate = startDate;
    req.endDate = endDate;
*/
    if ( startDate > endDate ) {
        return next({ msgCode: 3309 });
    }
    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    return next();
};


module.exports = {
    getAllMerchantParams,
    updateMerchantStatusParams,
    getMerchantReportsParam
};