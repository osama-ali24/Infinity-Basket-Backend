const _ = require('lodash'),
    winston = require('../../../../../config/winston'),
    multer = require('../../../../../config/multer'),
    responseModule = require('../../../../../config/response'),
    logController = require('../../../logger/controller/logging.controller'),
    asyncLib = require('async'),
    mongoose = require('mongoose'),
    promoCodes = mongoose.model('promoCodes'),
    productCatalouge = mongoose.model('productCatalouge'),
    userPromos = mongoose.model('userPromos'),
    orders = mongoose.model('orders');

let fetchPromoCodeListing = (req, res, next) => {
    try {
        let offset = req.query.offset ? parseInt(req.query.offset) : 0,
            limit = req.query.limit ? parseInt(req.query.limit) : 10,
            status = req.query.status ? parseInt(req.query.status) : 0;

        let filters = {
                status: status,
            },
            fields = {
                'code': 1,
                'name': 1,
                'startDate': 1,
                'expiryDate': 1,
                'percentage': 1,
                'maxDiscount': 1,
                'promoType': 1,
                'applicantType': 1,
                'numberOfApplications': 1,
                'userType': 1,
                'isHidden': 1
            },
            totalRecords = 0;

        promoCodes.count(filters).then(count => {
            totalRecords = count;
        }).catch(err => {
            winston.error(err);
        });

        return promoCodes.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).lean()
            .then(promoCodesList => {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promos listing fetched successfully.',
                    data: {
                        promoCodesList: promoCodesList,
                        promoCodeCounts: totalRecords

                    }
                });
            }).catch(err => {
                winston.error(err);
                logController.createLog('error', 'high', 'Fetching promocodes list.', 'admin', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 8000 });
            });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Fetching promocodes list.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8000 });
    }
};

let addPromoCode = (req, res, next) => {
    if (req.isPromoCodeExists) {
        return next({ msgCode: 8023 });
    }

    try {
        let code = _.trim(req.body.code),
            name = _.trim(req.body.name),
            startDate = parseInt(req.body.startDate),
            expiryDate = parseInt(req.body.expiryDate),
            maxDiscount = parseInt(req.body.maxDiscount),
            promoType = parseInt(req.body.promoType),
            applicantType = 0,
            numberOfApplications = parseInt(req.body.numberOfApplications),
            promoText = _.trim(req.body.promoText),
            percentage = parseInt(req.body.percentage),
            status = parseInt(req.body.status) || 1,
            forDeviceTypeUsers = req.body.forDeviceTypeUsers || false,
            isSend = req.body.isSend || false,
            lastOrderAmount = req.body.lastOrderAmount || 0,
            image = _.trim(req.body.image) || '',
            mobileImage = _.trim(req.body.mobileImage) || '',
            isHidden = req.body.isHidden || false;

        let promoCode = new promoCodes({
            code,
            name,
            startDate,
            expiryDate,
            maxDiscount,
            promoType,
            applicantType,
            numberOfApplications,
            promoText,
            percentage,
            status,
            forDeviceTypeUsers,
            isSend,
            lastOrderAmount,
            image,
            mobileImage,
            isHidden
        });

        return promoCode.save((err) => {
            if (err) {
                winston.error(err);
                return next({ msgCode: 8019 });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Promocode added successfully.',
                data: {
                    isPromoCodeCreated: true
                }
            });
        });
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while creating promocode.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8019 });
    }
};

let updatePromoCode = (req, res, next) => {
    try {
        let promoCodeId = req.body.promoCodeId,
            expiryDate = _.trim(req.body.expiryDate),
            numberOfApplications = parseInt(req.body.numberOfApplications),
            status = parseInt(req.body.status) || 1,
            isSend = req.body.isSend || false,
            image = _.trim(req.body.image) || '',
            mobileImage = _.trim(req.body.mobileImage) || '',
            isHidden = req.body.isHidden || false,
            name = _.trim(req.body.name),
            applicantType = 0,
            maxDiscount = parseInt(req.body.maxDiscount),
            promoText = _.trim(req.body.promoText);

        return promoCodes.findOneAndUpdate({ _id: promoCodeId }, {
            name,
            expiryDate,
            promoText,
            status,
            isSend,
            numberOfApplications,
            image,
            mobileImage,
            isHidden,
            maxDiscount,
            applicantType,
        }, { new: true }).then((updatedPromoCode) => {
            if (updatePromoCode) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promocode updated successfully.',
                    data: {
                        isPromoCodeUpdated: true
                    }
                });
            } else {
                return next({ msgCode: 8019 });
            }
        });
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while updating promocode.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8019 });
    }
};

let fetchPromoCodeDetails = (req, res, next) => {
    let promoCodeId = _.trim(req.params.promoCodeId);
    return promoCodes.findOne({
        _id: promoCodeId,
    }).then((promoCodeDetails) => {
        if (!promoCodeDetails) {
            return next({ msgCode: 8025 });
        }

        let promoCodeUsers = 0,
            totalPromoAmount = 0,
            promoOrders = [];

        return asyncLib.parallel([
            (totalOrdersDiscountCb) => {
                return orders.aggregate([
                    { $match: { 'amounts.promoCodeId': promoCodeId } },
                    { $group: { _id: null, amount: { $sum: '$amounts.promoCodeDiscount' } } }
                ]).then(totalDiscountedAmount => {
                    if (totalDiscountedAmount.length > 0) {
                        totalPromoAmount = totalDiscountedAmount[0].amount;
                    }
                    return totalOrdersDiscountCb();
                }).catch(err => {
                    winston.error(err);
                    return totalOrdersDiscountCb(err);
                });
            },
            (ordersCb) => {
                return orders.find({
                    'amounts.promoCodeId': promoCodeId,
                }).skip(0).limit(20).sort({ 'orderDateTimes.endTime': -1 }).populate('userId', 'userData').lean().then((promoCodeOrders) => {
                    if (promoCodeOrders) {
                        promoOrders = promoCodeOrders;
                    }
                    return ordersCb();
                }).catch(err => {
                    winston.error(err);
                    return ordersCb(err);
                });
            },
            (userPromosCb) => {

                return userPromos.count({ promoCodeId: promoCodeId, usedCount: { $gte: 1 } }).then((userPromosCount) => {
                    promoCodeUsers = userPromosCount;
                    return userPromosCb();
                }).catch(err => {
                    winston.error(err);
                    return userPromosCb(err);
                });
            },
        ], err => {
            if (err) {
                winston.error(err);
                logController.createLog('error', 'high', 'Fetching order list.', 'merchant', req.user._id, { err }, req.clientIp);
                return next({ msgCode: 33007 });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: 'PromoCode details fetched successfully',
                data: {
                    promoCodeDetail: promoCodeDetails,
                    totalUsers: promoCodeUsers,
                    totalPromoAmount: totalPromoAmount,
                    promoOrders: promoOrders
                }
            });
        });

    }).catch(err => {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while fetching promocode Details.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8029 });
    });
};

let deletePromoCode = async(req, res, next) => {
    try {
        return promoCodes.findOneAndUpdate({ _id: req.params.promoCodeId, status: { $ne: 3 } }, {
            status: 3
        }, { new: true }).then((promoCodeDeleted) => {
            if (promoCodeDeleted) {
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promo code deleted successfully',
                    data: {
                        isPromoCodeDeleted: true
                    }
                });
            } else {
                return next({ msgCode: 8025 });
            }
        });
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while deleting promocode.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8030 });
    }
};

let promoImageMediaUploaded = (req, res, next) => {
    try {
        if (req.files && req.files.length > 0) {
            multer.resizeAndUpload(
                req.files[0].location,
                req.files[0].key.split('1000X1000/')[1],
                config.aws.s3.promoImageResizeDirectory,
                config.aws.s3.promoImageMediumResizeDirectory,
                config.aws.s3.promoImageDirectory
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Promocode image upload successfully.',
                data: { url: req.files[0].location }
            });
        } else {
            return next({ msgCode: 8034 });
        }
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while uploading promocode image.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8034 });
    }
};

let promoMobileImageMediaUploaded = (req, res, next) => {
    try {
        if (req.files && req.files.length > 0) {
            multer.resizeForMobileAndUpload(
                req.files[0].location,
                req.files[0].key.split('1000X1000/')[1],
                config.aws.s3.promoMobileImageDirectory,
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Promocode mobile image upload successfully.',
                data: { url: (req.files[0].location).replace('/1000X1000/', '/370X140/') }
            });
        } else {
            return next({ msgCode: 8034 });
        }
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while uploading promocode mobile image.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8034 });
    }
};

let uploadMultipleFiles = (req, res, next) => {
    try {
        if (req.files && req.files.length > 0) {
            let fileArrayUrl = [];
            req.files.forEach(element => {
                multer.compressImages(
                    element.location,
                    element.key,
                    config.aws.s3.productCatalougeDirectory,
                );
                fileArrayUrl.push({
                    url: element.location
                });
            });

            return responseModule.successResponse(res, {
                success: 1,
                message: 'Multiple files uploaded.',
                data: { url: fileArrayUrl }
            });
        } else {
            return next({ msgCode: 8034 });
        }
    } catch (err) {
        console.log(err);
        logController.createLog('error', 'high', 'Error occured while uploading promocode mobile image.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8034 });
    }
};

let togglePromoCodeStatus = async(req, res, next) => {
    try {
        let status = (req.body.status === true) ? 1 : 0;

        return promoCodes.findOneAndUpdate({ _id: req.promoCode._id }, {
            status: status
        }, { new: true }).then((isPromoCodeUpdated) => {
            if (isPromoCodeUpdated) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promo code updated successfully',
                    data: {
                        isPromoCodeUpdated: true
                    }
                });
            } else {
                return next({ msgCode: 8033 });
            }
        });
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8033 });
    }
};

let addMultiplesFiles = async(req, res, next) => {
    try {
        let productsArray = req.body.productsArray || [];
        if (productsArray && productsArray.length) {
            let addProductsInCatalouge = productCatalouge.insertMany(productsArray);
            if (!addProductsInCatalouge) {
                return next({ msgCode: 8037 });
            }
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Products added in catalouge successfully',
                data: {}
            });
        }
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8037 });
    }
};

let addProductInCatalogueMethod = async(req, res, next) => {
    try {
        let newObj = {
                productName: _.trim(req.body.productName),
                url: req.body.imageUrl || [],
                vendorType: _.trim(req.body.merchantType),
                stockAvailability: req.body.stockAvailability ? parseInt(req.body.stockAvailability) : 0,
                color: req.body.color && req.body.color.length ? req.body.color : [],
                description: req.body.description ? req.body.description : '',
                dimension: { width: req.body.dimension && req.body.dimension.width ? req.body.dimension.width : 0, height: req.body.dimension.height ? req.body.dimension.height : 0 },
                price: req.body.price ? parseFloat(req.body.price) : 0,
                unit: req.body.unit ? req.body.unit : '',
                weight: req.body.weight ? req.body.weight : 0,
                quantityInUnit: req.body.quantityInUnit ? req.body.quantityInUnit : 0
            },
            productAdded = await new productCatalouge(newObj).save();

        if (!productAdded) {
            return next({ msgCode: 8037 });
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Products added in catalouge successfully',
            data: {}
        });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8037 });
    }
};

let getProducts = async(req, res, next) => {
    try {
        const offset = parseInt(_.trim(req.params.offset)) || 0,
            limit = parseInt(_.trim(req.params.limit)) || 10,
            search = _.trim(req.query.searchText) || '',
            sortValue = req.query.sort || 0;

        let filters = {
                productName: {
                    $regex: search,
                    $options: 'i'
                },
                isArchive: false
            },
            sort = {
                createdAt: -1
            };


        if (sortValue == 1) {
            sort = { productName: -1 };
        } else if (sortValue == 2) {
            sort = { vendorType: -1 };
        } else if (sortValue == 3) {
            sort = { status: -1 };
        }

        let fields = {
            url: 1,
            productName: 1,
            isArchive: 1,
            vendorType: 1,
            color: 1,
            description: 1,
            dimension: 1,
            price: 1,
            quantityInUnit: 1,
            unit: 1,
            weight: 1,
            stockAvailability: 1,
        };

        let totalRecords = await productCatalouge.count(filters),
            productsFound = await productCatalouge.find(filters, fields)
            .populate({ path: 'vendorType', select: 'name' })
            .skip(offset).limit(limit).sort(sort).lean();

        if (productsFound && productsFound.length) {
            productsFound.forEach(element => {
                element.VendorTypeName = element && element.vendorType && element.vendorType.name || '';
                element.VendorTypeId = element && element.vendorType && element.vendorType._id || '';
                delete element.vendorType;
            });
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Products listing fetched successfully.',
            data: {
                products: productsFound,
                totalRecords: totalRecords
            }
        });
    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8038 });
    }
};

let productMarkAsArchive = async(req, res, next) => {
    try {
        let productId = _.trim(req.params.id),
            type = parseInt(req.params.type),
            updateFields = {};
        if (type === 0) {
            updateFields.isArchive = false;
        } else if (type === 1) {
            updateFields.isArchive = true;
        }
        let updateProduct = await productCatalouge.findOneAndUpdate({ _id: productId }, { $set: updateFields }, { new: true });

        if (!updateProduct) {
            return next({ msgCode: 8039 });
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Products status updated successfully.',
            data: {}
        });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occured while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8039 });
    }
};

let editProductInCatalogueMethod = async(req, res, next) => {
    try {
        let filter = { _id: req.body.productId };

        let updateObj = {};

        if (req.body.hasOwnProperty('productName') && req.body.productName) {
            updateObj.productName = req.body.productName.trim();
        }

        if (req.body.hasOwnProperty('imageUrl') && req.body.imageUrl) {
            updateObj.url = req.body.imageUrl;
        }

        if (req.body.hasOwnProperty('merchantType') && req.body.merchantType) {
            updateObj.vendorType = req.body.merchantType.trim();
        }

        if (req.body.hasOwnProperty('stockAvailability') && req.body.stockAvailability) {
            updateObj.stockAvailability = parseInt(req.body.stockAvailability) || 0;
        }

        if (req.body.hasOwnProperty('color') && req.body.color) {
            updateObj.color = req.body.color && req.body.color.length ? req.body.color : [];
        }

        if (req.body.hasOwnProperty('description') && req.body.description) {
            updateObj.description = req.body.description ? req.body.description : '';
        }

        if (req.body.hasOwnProperty('dimension') && req.body.dimension.width && req.body.dimension.height) {
            updateObj.dimension = { width: req.body.dimension.width ? req.body.dimension.width : 0, height: req.body.dimension.height ? req.body.dimension.height : 0 };
        }

        if (req.body.hasOwnProperty('price') && req.body.price) {
            updateObj.price = req.body.price || 0;
        }

        if (req.body.hasOwnProperty('unit') && req.body.unit) {
            updateObj.unit = req.body.unit || '';
        }

        if (req.body.hasOwnProperty('weight') && req.body.weight) {
            updateObj.weight = req.body.weight || 0;
        }

        if (req.body.hasOwnProperty('quantityInUnit') && req.body.quantityInUnit) {
            updateObj.quantityInUnit = req.body.quantityInUnit || 0;
        }

        let productAdded = await productCatalouge.update(filter, { $set: updateObj });

        if (!productAdded) {
            return next({ msgCode: 8037 });
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Products edited in catalogue successfully',
            data: {}
        });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8037 });
    }
};

let getProductCatalogueDetail = async(req, res, next) => {

    try {
        let productId = req.query.productId.trim();

        let productDetail = await productCatalouge.findOne({ _id: productId });

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Product from Catalogue fetched successfully.',
            data: { productDetail }
        });

    } catch (err) {
        winston.error(err);
        logController.createLog('error', 'high', 'Error occurred while toggling promocode status.', 'admin', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 8037 });
    }

};

let getColors = async(req, res, next) => {
    let colorArray = ['#FF6633', '#FFB399', '#FF33FF', '#FFFF99', '#00B3E6',
        '#E6B333', '#3366E6', '#999966', '#99FF99', '#B34D4D',
        '#80B300', '#809900', '#E6B3B3', '#6680B3', '#66991A',
        '#FF99E6', '#CCFF1A', '#FF1A66', '#E6331A', '#33FFCC',
        '#66994D', '#B366CC', '#4D8000', '#B33300', '#CC80CC',
        '#66664D', '#991AFF', '#E666FF', '#4DB3FF', '#1AB399',
        '#E666B3', '#33991A', '#CC9999', '#B3B31A', '#00E680',
        '#4D8066', '#809980', '#E6FF80', '#1AFF33', '#999933',
        '#FF3380', '#CCCC00', '#66E64D', '#4D80CC', '#9900B3',
        '#E64D66', '#4DB380', '#FF4D4D', '#99E6E6', '#6666FF'
    ];

    return responseModule.successResponse(res, {
        success: 1,
        message: 'Colors fetched successfully.',
        data: { colorArray }
    });
};

module.exports = {
    fetchPromoCodeListing,
    addPromoCode,
    updatePromoCode,
    fetchPromoCodeDetails,
    deletePromoCode,
    promoImageMediaUploaded,
    promoMobileImageMediaUploaded,
    togglePromoCodeStatus,
    uploadMultipleFiles,
    addMultiplesFiles,
    addProductInCatalogueMethod,
    getProducts,
    productMarkAsArchive,
    editProductInCatalogueMethod,
    getProductCatalogueDetail,
    getColors
};