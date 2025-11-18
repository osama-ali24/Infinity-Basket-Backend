/**
 * Created by Mushahid on 07/16/2018.
 */

const _ = require('lodash');
const mongoose = require('mongoose');
const banks = mongoose.model('banks');
const responseModule = require('../../../../config/response');


const resultObject = {
    success: 1,
    message: '',
    data: ''
};

let getBanks = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        search = _.trim(req.body.searchText) || "";

    let filters = {
        name : {
            $regex: search,
            $options: 'i'
        },
        isArchive: false
    };

    let fields = {
        name: 1,
        country: 1,
    };

    let totalRecords = 0;
    return banks.count(filters).then(count => {
        totalRecords = count;
        return banks.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 });
    }).then((bankFound) => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Bank listing fetched successfully.',
            data: {
                banks: bankFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        return next({msgCode: 80002});
    });
};

let addBank  = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        country = _.trim(req.body.country);

    let filters = {
        name: name,
        isArchive: false
    };

    let bankObject = {
        name: name,
        country: country
    };

    return banks.findOne(filters).then(bankFound => {
        if (bankFound) {
            throw {msgCode: 80008};
        } else {
            let newBank = new banks(bankObject);
            return newBank.save();
        }
    }).then(bankCreated => {
        if (bankCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Bank created successfully.',
                data: { banks: bankCreated }
            });
        } else {
            throw {msgCode: 80003};
        }
    }).catch(err => {
        return next({msgCode: err.msgCode});
    });

};


let editBank = (req, res, next) => {
    const bankId = _.trim(req.body.bankId),
        name = _.trim(req.body.name) || null,
        country = _.trim(req.body.country) || null;

    let filters = {
        _id: bankId,
        isArchive: false
    };

    let updateFields = {};


    if (name) {
        updateFields.name = name
    }

    if (country) {
        updateFields.country = country;
    }

    let promise = new Promise((resolve, reject) => {
        if (name) {
            return banks.findOne({ name: name, _id: { $ne: bankId }, isArchive: false }).then(bankFound => {
                resolve(bankFound);
            }).catch(err => {
                reject({msgCode: 80001});
            });
        } else {
            resolve(null);
        }
    });

    return promise.then((bankFound) => {
        if (bankFound) {
            throw {msgCode: 80008};
        } else {
            return banks.findOneAndUpdate(filters, {$set: updateFields}, {new: true});
        }
    }).then(bankUpdated => {
        if (bankUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Bank updated successfully.',
                data: {banks: bankUpdated}
            });
        } else {
            throw {msgCode: 80001};
        }
    }).catch(err => {
        return next({msgCode: err.msgCode});
    });
};


let deleteBank = (req, res, next)  => {
    let filter = { _id: req.body._id };
    let update = {
        isArchive:true
    };
    return banks.findOneAndUpdate(filter, { $set: update }, { new: true }).then(updatedBank => {
        if ( updatedBank ) {
            resultObject.message = 'Bank deleted successfully.';
            responseModule.successResponse(res, resultObject);
        } else {
            return next({ msgCode: 80004 });
        }
    }).catch(err => {
        return next({ msgCode: 80004 });
    });
};

module.exports = {
    getBanks,
    addBank,
    editBank,
    deleteBank,
};