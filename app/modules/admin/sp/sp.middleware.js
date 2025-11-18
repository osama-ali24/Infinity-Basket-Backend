/**
 * Created by Majid on 1/16/2018.
 */

const winston = require('winston'),
    moment = require('moment');
let spStatuses = [ 'new', 'rejected', 'active' ];
let spUpdateStatuses = [ 'accept', 'reject', 'block', 'unblock', 'regular', 'backup' ];

let getAllSpParams = (req, res, next) => {


    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    return next();

};

let updateSpStatusParams = (req, res, next) => {
    req.assert('spId', 4413).notEmpty();
    req.assert('status', 4400).notEmpty();

    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    let check = spUpdateStatuses.indexOf(req.body.status);
    if ( check < 0 ) {
        throw { msgCode: 4401 };
    }
    return next();
};
let getSpReportsParam = (req, res, next) => {
    req.assert('spId', 4406).notEmpty();
    req.assert('startDate', 4407).notEmpty();
    req.assert('endDate', 4408).notEmpty();
    let startDate = req.body.startDate,
        endDate = req.body.endDate;
    /*let startDate = moment.utc(startTime).unix();
    let endDate = moment.utc(endTime).unix() + 86400;
    req.startDate = startDate;
    req.endDate = endDate;*/
    if ( startDate > endDate ) {
        return next({ msgCode: 4409 });
    }
    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    return next();
};

let getBackupDriversParam = (req, res, next) => {
    req.assert('orderId', 4406).notEmpty();
    const errors = req.validationErrors();
    if ( errors ) {
        winston.error('Error ', errors[ 0 ]);
        return next(errors[ 0 ]);
    }

    return next();
};


module.exports = {
    getAllSpParams,
    updateSpStatusParams,
    getSpReportsParam,
    getBackupDriversParam,
};