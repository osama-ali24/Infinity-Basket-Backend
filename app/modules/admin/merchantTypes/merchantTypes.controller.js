/**
 * Created by Majid on 5/9/2018.
 */
const passport = require('passport'),
    winston = require('winston'),
    _ = require('lodash'),
    responseModule = require('../../../../config/response'),
    globalLib = require('../../globals/global.library.js'),
    mongoose = require('mongoose'),
    multer = require('../../../../config/multer'),
    accounts = mongoose.model('accounts'),
    merchantTypes = mongoose.model('merchantTypes');


let uploadMerchantTypeImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.merchantTypeMediumResizeDirectory,
            config.aws.s3.merchantTypeSmallResizeDirectory,
            config.aws.s3.merchantTypeLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image uploaded successfully.',
            data: { url: req.files[0].location }
        });
    }
    catch (err) {
        winston.error(err);
        return next({ msgCode: 3001 });
    }
};

let addMerchantType = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        image = _.trim(req.body.image),
        isPreparationTimeRequire = req.body.isPreparationTimeRequire || false,
        isAllergic = req.body.isAllergic || false,
        order = req.body.order;

    let filters = {
        name: name
    };

    let merchantObject = {
        name: name,
        image: image,
        isPreparationTimeRequire: isPreparationTimeRequire,
        isAllergic: isAllergic,
        order
    };

    return merchantTypes.findOne(filters).then(merchantTypeFound => {
        if (merchantTypeFound) {
            throw { msgCode: 3004 };
        } else {
            let newMerchantType = new merchantTypes(merchantObject);
            return newMerchantType.save();
        }
    }).then(merchantTypeCreated => {
        if (merchantTypeCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Merchant-type created successfully.',
                data: { merchantType: merchantTypeCreated }
            });
        } else {
            throw { msgCode: 3005 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode });
    });

};

let editMerchantType = (req, res, next) => {
    const merchantTypeId = _.trim(req.body.merchantTypeId),
        name = _.trim(req.body.name) || null,
        image = _.trim(req.body.image) || null,
        isArchive = req.body.isArchive || false,
        isPreparationTimeRequire = req.body.isPreparationTimeRequire || false,
        isAllergic = req.body.isAllergic || false,
        order = req.body.order;

    let filters = {
        _id: merchantTypeId
    };

    let updateFields = {};


    if (name) {
        updateFields.name = name
    }

    if (image) {
        updateFields.image = image;
    }

    if (order) {
        updateFields.order = order;
    }

    updateFields.isArchive = isArchive;
    if (isPreparationTimeRequire === true || isPreparationTimeRequire === false) {
        updateFields.isPreparationTimeRequire = isPreparationTimeRequire;
    }

    if (isAllergic === true || isAllergic === false) {
        updateFields.isAllergic = isAllergic;
    }

    let promise = new Promise((resolve, reject) => {
        if (name) {
            return merchantTypes.findOne({ name: name, _id: { $ne: merchantTypeId } }).then(merchantTypeFound => {
                resolve(merchantTypeFound);
            }).catch(err => {
                reject({ msgCode: 3006 });
            });
        } else {
            resolve(null);
        }
    });

    return promise.then((merchantTypeFound) => {
        if (merchantTypeFound) {
            throw { msgCode: 3004 };
        } else {
            return merchantTypes.findOneAndUpdate(filters, { $set: updateFields }, { new: true });
        }
    }).then(merchantTypeUpdated => {
        if (merchantTypeUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Merchant-type updated successfully.',
                data: { merchantType: merchantTypeUpdated }
            });
        } else {
            throw { msgCode: 3006 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode });
    });
};

let getMerchantTypes = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        search = _.trim(req.body.searchText) || "";

    let filters = {
        name: {
            $regex: search,
            $options: 'i'
        }
    };

    let fields = {
        name: 1,
        image: 1,
        isArchive: 1,
        isPreparationTimeRequire: 1,
        isAllergic: 1,
        order: 1
    };

    let totalRecords = 0;
    return merchantTypes.count(filters).then(count => {
        totalRecords = count;
        return merchantTypes.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 });
    }).then((merchantTypesFound) => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Merchant-types listing fetched successfully.',
            data: {
                merchantTypes: merchantTypesFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        return next({ msgCode: 3007 });
    });
};

module.exports = {
    uploadMerchantTypeImage,
    addMerchantType,
    editMerchantType,
    getMerchantTypes
};
