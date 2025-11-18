/**
 * Created by Majid on 5/17/2018.
 */
const passport = require('passport'),
    winston = require('winston'),
    _ = require('lodash'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library.js'),
    mongoose = require('mongoose'),
    multer = require('../../../../config/multer'),
    vehicleTypes = mongoose.model('vehicleTypes');

let addVehicleType  = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name));

    let filters = {
        name: name
    };

    let vehicleTypeObject = {
        name: name
    };

    return vehicleTypes.findOne(filters).then(cityFound => {
        if (cityFound) {
            throw {msgCode: 5001};
        } else {
            let newVehicleType = new vehicleTypes(vehicleTypeObject);
            return newVehicleType.save();
        }
    }).then(vehicleTypeCreated => {
        if (vehicleTypeCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Vehicle type created successfully.',
                data: { vehicleType: vehicleTypeCreated }
            });
        } else {
            throw {msgCode: 5002};
        }
    }).catch(err => {
        return next({msgCode: err.msgCode});
    });

};

let editVehicleType = (req, res, next) => {
    const vehicleTypeId = _.trim(req.body.vehicleTypeId),
        name = _.trim(req.body.name) || null;

    let filters = {
        _id: vehicleTypeId
    };

    let updateFields = {};


    if (name) {
        updateFields.name = name
    }

    let promise = new Promise((resolve, reject) => {
        if (name) {
            return vehicleTypes.findOne({ name: name, _id: { $ne: vehicleTypeId } }).then(vehicleTypeFound => {
                resolve(vehicleTypeFound);
            }).catch(err => {
                reject({msgCode: 5004});
            });
        } else {
            resolve(null);
        }
    });

    return promise.then((vehicleTypeFound) => {
        if (vehicleTypeFound) {
            throw {msgCode: 5001};
        } else {
            return vehicleTypes.findOneAndUpdate(filters, {$set: updateFields}, {new: true});
        }
    }).then(vehicleTypeUpdated => {
            if (vehicleTypeUpdated) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Vehicle type updated successfully.',
                    data: {vehicleType: vehicleTypeUpdated}
                });
            } else {
                throw {msgCode: 5004};
            }
        }).catch(err => {
            return next({msgCode: err.msgCode});
        });
};

let getVehicleTypes = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        search = _.trim(req.body.searchText) || "";

    let filters = {
        name : {
            $regex: search,
            $options: 'i'
        }
    };

    let fields = {
        name: 1
    };

    let totalRecords = 0;
    return vehicleTypes.count(filters).then(count => {
        totalRecords = count;
        return vehicleTypes.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 });
    }).then((vehicleTypesFound) => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Vehicle types listing fetched successfully.',
            data: {
                vehicleTypes: vehicleTypesFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        return next({msgCode: 5005});
    });
};

module.exports = {
    addVehicleType,
    editVehicleType,
    getVehicleTypes
};
