const winston = require('../../../../../config/winston'),
    responseModule = require('../../../../../config/response'),
    logController = require('../../../logger/controller/logging.controller'),

    mongoose = require('mongoose'),
    productCSVFiles = mongoose.model('productCSVFiles');


let addProductCSVURL = async (req, res, next) => {
    try {
        if (req.files && req.files.length > 0) {
            console.log(req.files[0]);
            let productCSVAdded = await new productCSVFiles({
                csvUrl: req.files[0].location,
                isImported: false,
                isErrorOccurred: false,
            }).save();
            if (!productCSVAdded) {
                return next({ msgCode: 8044 });
            }
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Products CSV File Uploaded successfully',
                data: {}
            });
        } else {
            return next({ msgCode: 8046 });
        }
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while uploading promocode image.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8046 });
    }
};

let getProductsCSVFilesListing = async (req, res, next) => {
    try {
        let offset = (req.body.offset) ? parseInt(req.body.offset) : 0,
            limit = (req.body.limit) ? parseInt(req.body.limit) : 20;

        let productCSVFilesListing = await productCSVFiles.find({}, { __v: 0, updatedAt: 0 }).sort({ createdAt: -1 }).skip(offset).limit(limit).lean();
        let productCSVFilesCount = await productCSVFiles.countDocuments({});

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Products CSV Files Listing fetched successfully',
            data: {
                productCSVFiles: productCSVFilesListing,
                totalCount: productCSVFilesCount
            }
        });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while uploading promocode image.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8047 });
    }
};

module.exports = {
    addProductCSVURL,
    getProductsCSVFilesListing,
};