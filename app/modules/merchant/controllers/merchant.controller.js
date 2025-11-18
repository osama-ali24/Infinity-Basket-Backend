/**
 * Created by Majid on 5/9/2018.
 */
const // passport = require('passport'),
    winston = require('winston'),
    _ = require('lodash'),
    asyncLib = require('async'),
    moment = require('moment'),
    path = require('path'),
    ukPostcode = require('uk-postcode'),
    responseModule = require('../../../../config/response'),
    NodeGeocoder = require('node-geocoder'),
    // globalLib = require('../../globals/global.library.js'),
    logController = require('../../logger/controller/logging.controller'),
    stripe = require('stripe')(config.stripe.secretKey),
    multer = require('../../../../config/multer'),
    stripeLib = require('../../stripe/stripe.library'),
    mongoose = require('mongoose'),
    categories = mongoose.model('categories'),
    banks = mongoose.model('banks'),
    products = mongoose.model('products'),
    productCatalouge = mongoose.model('productCatalouge'),
    promotions = mongoose.model('promotions'),
    settings = mongoose.model('settings'),
    accounts = mongoose.model('accounts'),
    webBanner = mongoose.model('webBanner'),
    options = {
        provider: 'google',

        // Optional depending on the providers
        httpAdapter: 'https', // Default
        apiKey: config.googleMapsAPI, // for Mapquest, OpenCage, Google Premier
        formatter: null // 'gpx', 'string', ...
    },
    geocoder = NodeGeocoder(options);
// stripeConnectedAccounts = mongoose.model('stripeConnectedAccounts');


let addCategory = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        parent = req.body.parentCategoryId ? _.trim(req.body.parentCategoryId) : null,
        isParentCategory = req.body.isParentCategory ? req.body.isParentCategory : false,
        position = req.body.position ? req.body.position : 1;

    let filters = {
        name: name,
        merchant: req.user._id,
        isArchive: false,
        position: position
    };

    let categoryObject = {
        position: position,
        name: name,
        merchant: req.user._id,
        productsLinked: 0,
        parent: parent,
        isParentCategory
    };

    return categories.findOne(filters).then(categoryFound => {
        if (categoryFound) {
            throw { msgCode: 11001 };
        } else {
            let newCategory = new categories(categoryObject);
            return newCategory.save();
        }
    }).then(categoryCreated => {
        if (categoryCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Category created successfully.',
                data: { category: categoryCreated }
            });
        } else {
            throw { msgCode: 11002 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Add Category.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11002 });
    });

};

let editCategory = (req, res, next) => {
    const categoryId = _.trim(req.body.categoryId),
        name = _.startCase(_.trim(req.body.name)) || null,
        isArchive = req.body.isArchive,
        parent = req.body.parentCategoryId ? _.trim(req.body.parentCategoryId) : null,
        isParentCategory = req.body.isParentCategory ? req.body.isParentCategory : false,
        position = req.body.position ? req.body.position : null;
     

    let updateCategory = {};

    if (name) {
        updateCategory.name = name;
    }

    if (parent) {
        updateCategory.parent = parent;
    }

    if (isParentCategory === true || isParentCategory === false) {
        updateCategory.isParentCategory = isParentCategory;
        if (isParentCategory === true) {
            updateCategory.parent = null;
        }
    }

    if (isArchive == false || isArchive == true) {
        updateCategory.isArchive = isArchive;
    }
    if(position)
    {
        updateCategory.position=position;
    }

    return categories.findOne({ name: name, merchant: req.user._id, isArchive: false, _id: { $ne: categoryId } })
        .then(categoryFound => {
            if (categoryFound) {
                throw { msgCode: 11001 };
            } else {
                return categories.findOneAndUpdate({ _id: categoryId }, { $set: updateCategory }, { new: true });
            }
        }).then(categoryUpdated => {
            if (categoryUpdated) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Category updated successfully.',
                    data: { category: categoryUpdated }
                });
            } else {
                throw { msgCode: 11004 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Edit Category.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 11004 });
        });
};

let getLinkedProducts = (req, res, next) => {
    const categoryId = _.trim(req.params.categoryId),
        offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10;

    let filters = {
        category: categoryId,
        merchant: req.user._id,
        isArchive: false
    };

    let fields = {
        name: 1
    };

    let totalRecords = 0;

    return products.count(filters).then(count => {
        totalRecords = count;
        return products.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();
    }).then(productsFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Products list fetched successfully.',
            data: {
                products: productsFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Products list fetch by category Id.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11026 });
    });

};

let getCategoriesList = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        searchText = _.trim(req.body.searchText) || '';

    let filters = {
        merchant: req.user._id,
        name: { '$regex': searchText, '$options': 'i' },
        isArchive: false
    };

    let fields = {
        name: 1,
        productsLinked: 1,
        isParentCategory: 1,
        position:1,
    };

    let totalRecords = 0;

    return categories.count(filters).then(count => {
        totalRecords = count;
        return categories.find(filters, fields).populate('parent').skip(offset).limit(limit).sort({ position: -1 , productsLinked: -1}).lean();
    }).then(categoriesFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Categories list fetched successfully.',
            data: {
                categories: categoriesFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Categories list fetch.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11005 });
    });
};

let uploadProductImage = (req, res, next) => {
    // try {
    //console.log("my request is:" , req)
    console.log("I am in")
    //console.log(req)
    //console.log(req.files)
    console.log("*****location", req.files[0].location)
    console.log("*****key", req.files[0].key)
    console.log("*******key split", req.files[0].key.split('1000X1000/')[1])
    multer.resizeAndUpload(
        req.files[0].location,
        req.files[0].key.split('1000X1000/')[1],
        config.aws.s3.productMediumResizeDirectory,
        config.aws.s3.productSmallResizeDirectory,
        config.aws.s3.productLargeResizeDirectory
    );

    return responseModule.successResponse(res, {
        success: 1,
        message: 'Image uploaded successfully.',
        data: { url: req.files[0].location }
    });
    //  } catch (err) {
    logController.createLog('error', 'high', 'Upload product image.', 'merchant', req.user._id, { err }, req.clientIp);
    return next({ msgCode: 11017 });
    //}
};

let productPromise = (productObject, sideOptions) => {
    return new Promise(function (resolve, reject) {

        if (sideOptions && sideOptions.length > 0) {
            let sideOptionsArray = [],
                sideOptionObject = {
                    title: null,
                    select: null,
                    options: []
                },
                optionsArray = [];
            asyncLib.forEachSeries(sideOptions, (sideOption, optionsCb) => {
                sideOptionObject = {
                    title: null,
                    select: null,
                    options: []
                };
                optionsArray = [];

                if (sideOption._id) {
                    sideOptionObject._id = sideOption._id;
                }

                if (sideOption && sideOption.title) {
                    sideOptionObject.title = sideOption.title;
                } else {
                    optionsCb({ msgCode: 11018 });
                }

                if (sideOption && sideOption.select) {
                    sideOptionObject.select = sideOption.select;
                } else {
                    optionsCb({ msgCode: 11019 });
                }

                if (sideOption.options && sideOption.options.length > 0) {
                    asyncLib.forEachSeries(sideOption.options, (option, itemCb) => {
                        if (option && option.option) {
                            if (option._id) {
                                optionsArray.push({
                                    option: option.option,
                                    price: option.price,
                                    _id: option._id,
                                    isArchive: option.isArchive
                                });
                            } else {
                                optionsArray.push({
                                    option: option.option,
                                    price: option.price || 0,
                                    isArchive: option.isArchive || false
                                });
                            }
                            itemCb();
                        } else {
                            itemCb({ msgCode: 11016 });
                        }
                    }, (err) => {
                        if (err) {
                            optionsCb({ msgCode: err.msgCode || 11015 });
                        } else {
                            sideOptionObject.options = optionsArray;
                            sideOptionsArray.push(sideOptionObject);
                            optionsArray = [];
                            optionsCb();
                        }
                    });
                } else {
                    optionsCb({ msgCode: 11020 });
                }

            }, (err) => {
                if (err) {
                    reject(err);
                } else {
                    productObject.sideOptions = sideOptionsArray;
                    let filters = (productObject._id == undefined) ? {
                        name: productObject.name,
                        merchant: productObject.merchant
                    } : { _id: productObject._id };
                    return products.findOneAndUpdate(filters, { $set: productObject }, {
                        upsert: true,
                        setDefaultsOnInsert: true,
                        new: true
                    }).then(productResponse => {
                        if (productResponse) {
                            resolve(productResponse);
                        } else {
                            reject({ msgCode: 11014 });
                        }
                    }).catch(err => {
                        reject(err);
                    });
                }
            });
        } else {
            let filters = (productObject._id == undefined) ? {
                name: productObject.name,
                merchant: productObject.merchant
            } : { _id: productObject._id };
            return products.findOneAndUpdate(filters, { $set: productObject }, {
                upsert: true,
                setDefaultsOnInsert: true,
                new: true
            }).then(productResponse => {
                if (productResponse) {
                    resolve(productResponse);
                } else {
                    reject({ msgCode: 11014 });
                }
            }).catch(err => {
                reject(err);
            });
        }
    });
};

let addProduct = (req, res, next) => {
    const name = _.trim(req.body.name),
        image = req.body.image || [],
        description = _.trim(req.body.description) || '',
        unit = _.trim(req.body.unit),
        quantityInUnit = parseFloat(_.trim(req.body.quantityInUnit)),
        category = _.trim(req.body.category),
        stockAvailable = parseInt(_.trim(req.body.stockAvailable)),
        price = parseFloat(_.trim(req.body.price)),
        discountedPrice = parseFloat(_.trim(req.body.discountedPrice)) || 0,
        sideOptions = req.body.sideOptions || null,
        isAgeRestricted = req.body.isAgeRestricted,
        // isAllergies = req.body.isAllergies,
        promotionId = _.trim(req.body.promotionId) || null;

    let filters = {
        name: name,
        merchant: req.user._id,
        isArchive: false
    };

    let productObject = {
        name: name,
        description: description,
        image: image,
        unit: unit,
        quantityInUnit: quantityInUnit,
        category: category,
        merchant: req.user._id,
        stockAvailable: stockAvailable,
        price: price,
        discountedPrice: discountedPrice,
        sideOptions: [],
        promotionId: promotionId,
        isAgeRestricted: isAgeRestricted,
        // isAllergies: isAllergies
    };

    if (discountedPrice > price) {
        throw { msgCode: 11028 };
    }

    return categories.count({ _id: category }).then(count => {
        if (count === 0) {
            throw { msgCode: 11027 };
        } else {
            if (promotionId) {
                return promotions.findOne({ _id: promotionId });
            }
            return 1;
        }
    }).then(promotionCheck => {
        if (promotionCheck) {
            if (promotionCheck != 1) {
                if (promotionCheck.endDate < moment().unix()) {
                    throw { msgCode: 11044 };
                }
                productObject.promotionalPrice = (price - ((price / 100) * promotionCheck.discountPercentage)).toFixed(2);
            }
            return products.findOne(filters);
        }
        throw { msgCode: 11042 };
    }).then(productFound => {
        if (productFound) {
            throw { msgCode: 11013 };
        } else {
            return productPromise(productObject, sideOptions);
        }
    }).then(productCreated => {
        if (productCreated) {
            categories.update({ _id: category, merchant: req.user._id }, { $inc: { productsLinked: 1 } }).exec();
            accounts.update({ _id: req.user._id }, { $inc: { 'merchantData.productsLinked': 1 } }).exec();
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Product created successfully.',
                data: { product: productCreated }
            });
        } else {
            throw { msgCode: 11014 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Add Product.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11014 });
    });

};

let editProduct = (req, res, next) => {
    const productId = _.trim(req.body.productId),
        name = _.trim(req.body.name) || null,
        description = _.trim(req.body.description) || '',
        image = req.body.image || [],
        unit = _.trim(req.body.unit) || null,
        quantityInUnit = parseFloat(_.trim(req.body.quantityInUnit)) || 0,
        category = _.trim(req.body.category) || null,
        stockAvailable = parseInt(_.trim(req.body.stockAvailable)),
        price = parseFloat(_.trim(req.body.price)),
        discountedPrice = parseFloat(_.trim(req.body.discountedPrice)),
        sideOptions = req.body.sideOptions || null,
        isAgeRestricted = req.body.isAgeRestricted,
        // isAllergies = req.body.isAllergies,
        promotionId = _.trim(req.body.promotionId) || null;

    let filters = {
        name: name,
        merchant: req.user._id,
        isArchive: false,
        _id: {
            $ne: productId
        }
    },
        productObject = {
            _id: productId,
            description: description,
            promotionId: promotionId,
            isAgeRestricted: isAgeRestricted,
            // isAllergies: isAllergies
        },
        productObj = null;

    if (name) {
        productObject.name = name;
    }

    if (image) {
        productObject.image = image;
    }

    if (unit) {
        productObject.unit = unit;
    }

    if (quantityInUnit) {
        productObject.quantityInUnit = quantityInUnit;
    }

    if (category) {
        productObject.category = category;
    }

    if (stockAvailable >= 0) {
        productObject.stockAvailable = stockAvailable;
    }

    if (price >= 0) {
        productObject.price = price;
    }

    if (discountedPrice >= 0) {
        if (discountedPrice > price) {
            throw { msgCode: 11028 };
        }
        productObject.discountedPrice = discountedPrice;
    }

    return categories.count({ _id: category }).then(count => {
        if (count === 0) {
            throw { msgCode: 11027 };
        } else {
            if (promotionId) {
                return promotions.findOne({ _id: promotionId });
            }
            return 1;
        }
    }).then(promotionCheck => {
        if (promotionCheck) {
            if (promotionCheck != 1) {
                if (promotionCheck.endDate < moment().unix()) {
                    throw { msgCode: 11044 };
                }
                productObject.promotionalPrice = (price - ((price / 100) * promotionCheck.discountPercentage)).toFixed(2);
            }
            return products.findOne(filters);
        }
        throw { msgCode: 11042 };
    }).then(productFound => {
        if (productFound) {
            throw { msgCode: 11013 };
        } else {
            return products.findOne({ _id: productId, merchant: req.user._id });
        }
    }).then(productFound => {
        productObj = productFound;
        if (productFound) {
            return productPromise(productObject, sideOptions);
        } else {
            throw { msgCode: 11029 };
        }
    }).then(productUpdate => {
        if (productUpdate) {
            if (!(productObj.category.equals(category))) {
                categories.update({
                    _id: productObj.category,
                    merchant: req.user._id
                }, { $inc: { productsLinked: -1 } }).exec();
                categories.update({ _id: category, merchant: req.user._id }, { $inc: { productsLinked: 1 } }).exec();
            }
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Product updated successfully.',
                data: { product: productUpdate }
            });
        } else {
            throw { msgCode: 11014 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Edit Product.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11014 });
    });


};

let getProductsList = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        searchText = _.trim(req.body.searchText) || '';

    let filters = {
        merchant: req.user._id,
        name: { '$regex': searchText, '$options': 'i' },
        isArchive: false
    };

    /* let fields = {
        name: 1,
        unit: 1,
        stockAvailable: 1,
        price: 1,
        image: 1
    };*/

    let totalRecords = 0;

    return products.count(filters).then(count => {
        totalRecords = count;
        return products.find(filters).populate({
            path: 'category',
            select: 'name'
        }).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();
    }).then(productsFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Products list fetched successfully.',
            data: {
                products: productsFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Products list fetch.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11026 });
    });
};

let getProductById = (req, res, next) => {
    const productId = _.trim(req.params.productId);

    return products.findOne({ _id: productId, merchant: req.user._id, isArchive: false }).then(productFound => {
        if (productFound) {
            responseModule.successResponse(res, {
                success: 1,
                message: 'Product details fetched successfully.',
                data: {
                    product: productFound
                }
            });
        } else {
            throw { msgCode: 11023 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Products details fetch.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11022 });
    });
};

let deleteProduct = (req, res, next) => {
    const productId = _.trim(req.params.productId);

    let categoryId = null;

    return products.findOne({ _id: productId, merchant: req.user._id, isArchive: false })
        .then(productFound => {
            if (productFound) {
                categoryId = productFound.category;
                return products.update({
                    _id: productId,
                    merchant: req.user._id,
                    isArchive: false
                }, { $set: { isArchive: true } });
            } else {
                throw { msgCode: 11025 };
            }
        })
        .then(productDeleted => {
            if (productDeleted.n) {
                categories.update({ _id: categoryId, merchant: req.user._id }, { $inc: { productsLinked: -1 } }).exec();
                accounts.update({ _id: req.user._id }, { $inc: { 'merchantData.productsLinked': -1 } }).exec();
                responseModule.successResponse(res, {
                    success: 1,
                    message: 'Product deleted successfully.',
                    data: {}
                });
            } else {
                throw { msgCode: 11024 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Delete product.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 11024 });
        });
};

let addPromotion = (req, res, next) => {
    const label = _.startCase(_.trim(req.body.label)),
        image = _.trim(req.body.image),
        discountPercentage = req.body.discountPercentage,
        startDate = req.body.startDate,
        endDate = req.body.endDate + 84399;

    let newPromotion = {
        label: label,
        image: image,
        discountPercentage: discountPercentage,
        startDate: startDate,
        endDate: endDate,
        merchant: req.user._id
    };

    return promotions.findOne({ label: label, status: 1, merchant: req.user._id }).then(promotionFound => {
        if (promotionFound) {
            throw { msgCode: 11038 };
        } else {
            return new promotions(newPromotion).save();
        }
    }).then(promotionCreated => {
        if (promotionCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Promotion created successfully.',
                data: { promotion: promotionCreated }
            });
        } else {
            throw { msgCode: 11037 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Add Promotion.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11037 });
    });

};

let deletePromotion = (req, res, next) => {
    const promotionId = _.trim(req.params.promotionId);

    return promotions.findOne({ _id: promotionId, merchant: req.user._id, status: 1 })
        .then(promotionFound => {
            if (promotionFound) {
                return promotions.update({ _id: promotionId, merchant: req.user._id, status: 1 }, { $set: { status: 4 } });
            } else {
                throw { msgCode: 11039 };
            }
        })
        .then(promotionDeleted => {
            if (promotionDeleted.n) {
                products.update({
                    merchant: req.user._id,
                    isArchive: false,
                    promotionId: promotionId
                }, { $set: { promotionalPrice: 0, promotionId: null } }).exec();
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promotion deleted successfully.',
                    data: {}
                });
            } else {
                throw { msgCode: 11040 };
            }
        }).catch(err => {
            logController.createLog('error', 'high', 'Delete Promotion.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: err.msgCode || 11040 });
        });
};

let getPromotionsList = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        searchText = _.trim(req.body.searchText) || '',
        status = parseInt(req.body.status);

    let filters = {
        merchant: req.user._id,
        label: { '$regex': searchText, '$options': 'i' },
        status: status
    };

    let totalRecords = 0;

    return promotions.count(filters).then(count => {
        totalRecords = count;
        return promotions.find(filters).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();
    }).then(promotionsFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Promotions list fetched successfully.',
            data: {
                products: promotionsFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Promotions list fetch.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11041 });
    });
};

let getCategoryAndPromotionList = (req, res, next) => {

    asyncLib.parallel([
        (categoriesCb) => {
            let fields = {
                name: 1,
                parent: 1,
                _id: 1
            };
            categories.find({ merchant: req.user._id, isArchive: false }, fields).then(categoriesFound => {
                // categories.find({ isArchive: false }, { name: 1 }).then(categoriesFound => {
                var tree = unflatten(categoriesFound);
                var list = flatten(tree, '');
                categoriesCb(null, categoriesFound);
            }).catch(err => {
                categoriesCb(err);
            });
        },
        (promotionsCb) => {
            let unixTime = moment().unix();
            promotions.find({
                // merchant: req.user._id,
                startDate: { $lte: unixTime },
                endDate: { $gte: unixTime },
                status: 1,
                // type: 1
            }, { label: 1 })
                .then(categoriesFound => {
                    promotionsCb(null, categoriesFound);
                }).catch(err => {
                    promotionsCb(err);
                });
        }
    ], (err, results) => {
        if (err) {
            logController.createLog('error', 'high', 'Fetch product and categories list.', 'merchant', req.user._id, { err }, req.clientIp);
            return next({ msgCode: 11043 });
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Product/Categories list fetched successfully.',
            data: {
                categories: results[0],
                promotions: results[1]
            }
        });
    });

};


let getMerchantBanks = (req, res, next) => {
    let filters = {
        isArchive: false
    };
    return banks.find(filters).then(banksFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Banks fetched successfully.',
            data: { banks: banksFound }
        });
    }).catch(err => {
        return next({ msgCode: 11045 });
    });
};

let isMerchantConnectedAccountExits = (req, res, next) => {
    return stripeLib.isConnectedAccountExits({ accountId: req.user._id }, {}).then(cAccount => {
        if (cAccount) {
            req.merchantConnectedAccount = cAccount;
        }
        return next();
    });
};

let isMerchantConnectedAccountExitsOrNot = (req, res, next) => {
    return stripeLib.isConnectedAccountExits({ accountId: req.user._id }, {}).then(cAccount => {
        if (cAccount) {
            req.merchantConnectedAccount = cAccount;
            return next();
        }
        return next({ msgCode: 11059 });
    });
};

let isValidPostalCode = async (req, res, next) => {
    try {
        let postcode = ukPostcode.fromString(_.trim(req.body.bankPostalCode));
        if (postcode.isValid()) {
            return next();
        } else {
            return next({ msgCode: 11072 });
        }
    } catch (err) {
        return next({ msgCode: 11073 });
    }
};


let uploadMerchantVerificationDocuments = (req, res, next) => {
    if (req.merchantConnectedAccount) {
        return next();
    } else {
        asyncLib.parallel([
            (frontImageCB) => {
                let fileName = req.user.merchantData.documents.identityDocumentFront.split('verificationDocuments/'),
                    extension = path.extname(req.user.merchantData.documents.identityDocumentFront);
                return stripeLib.uploadFileToStripe({
                    purpose: 'identity_document',
                    filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + extension,
                    filePath: req.user.merchantData.documents.identityDocumentFront,
                }, (err, fileObject) => {
                    if (err) {
                        return frontImageCB(err);
                    }
                    req.stripeFrontDoc = fileObject.id;
                    return frontImageCB();
                });
            },
            (backImageCb) => {
                let fileName = req.user.merchantData.documents.identityDocumentBack.split('verificationDocuments/'),
                    extension = path.extname(req.user.merchantData.documents.identityDocumentBack);
                stripeLib.uploadFileToStripe({
                    purpose: 'identity_document',
                    filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + extension,
                    filePath: req.user.merchantData.documents.identityDocumentBack,
                }, (err, fileObjectBack) => {
                    if (err) {
                        return backImageCb(err);
                    }
                    req.stripeBackDoc = fileObjectBack.id;
                    return backImageCb();
                });
            }
        ], (err) => {
            if (err) {
                return next({ msgCode: 1807 });
            } else {
                return next();
            }
        });
    }
};

let uploadMerchantDocuments = (req, res, next) => {
    asyncLib.parallel([
        (frontImageCB) => {
            let fileName = req.body.docFront.split('verificationDocuments/'),
                extension = path.extname(req.body.docFront);
            return stripeLib.uploadFileToStripe({
                purpose: 'identity_document',
                filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + extension,
                filePath: req.body.docFront,
            }, (err, fileObject) => {
                if (err) {
                    return frontImageCB(err);
                }
                req.stripeFrontDoc = fileObject.id;
                return frontImageCB();
            });
        },
        (backImageCb) => {
            let fileName = req.body.docBack.split('verificationDocuments/'),
                extension = path.extname(req.body.docBack);
            stripeLib.uploadFileToStripe({
                purpose: 'identity_document',
                filename: (fileName.length >= 2) ? fileName[1] : moment().unix() + extension,
                filePath: req.body.docBack,
            }, (err, fileObjectBack) => {
                if (err) {
                    return backImageCb(err);
                }
                req.stripeBackDoc = fileObjectBack.id;
                return backImageCb();
            });
        }
    ], (err) => {
        if (err) {
            return next({ msgCode: 1807 });
        } else {
            return next();
        }
    });
};

let createStripePerson = async (req, res, next) => {
    try {
        await stripe.accounts.createPerson(
            _.trim(req.merchantConnectedAccount.connectedAccountId), {
            first_name: req.body.bankFirstName,
            last_name: req.body.bankLasttName,
            email: req.body.bankEmail,
            phone: req.user.merchantData.phoneNumber || '+44444463889',
            address: {
                city: req.body.bankCity,
                country: 'GB',
                line1: req.body.bankAddress1,
                line2: req.body.bankAddress2,
                postal_code: req.body.bankPostalCode,
                state: 'London'
            },
            dob: {
                day: 12,
                month: (11 + 1),
                year: 1994
            },
            relationship: {
                director: true,
                executive: true,
                owner: true,
                percent_ownership: '25',
                representative: true,
                title: req.body.bankJobTitle
            },
            verification: {
                document: {
                    back: req.stripeBackDoc,
                    front: req.stripeFrontDoc
                },
                additional_document: {
                    back: req.stripeBackDoc,
                    front: req.stripeFrontDoc
                }
            }
        },
            function (err, person) {
                // asynchronously called
                if (err) {
                    winston.error(err);
                    return next({ msgCode: 11070 });
                }

                if (person) {
                    req.person = person;
                    return next();
                }
            }
        );

    } catch (err) {
        return next({ msgCode: 11070 });
    }
};

let updateConnectedAccount = async (req, res, next) => {
    try {
        await stripe.accounts.update(
            _.trim(req.merchantConnectedAccount.connectedAccountId), {
            company: {
                directors_provided: true,
                executives_provided: true,
                owners_provided: true,
            }
        },
            function (err, account) {
                // asynchronously called
                if (err) {
                    winston.error(err);
                    return next({ msgCode: 11071 });
                }
                if (account) {
                    return next();
                }
            }
        );

    } catch (err) {
        return next({ msgCode: 11071 });
    }
};

let createMerchantConnectedAccount = (req, res, next) => {
    if (req.merchantConnectedAccount) {
        return next();
    } else {
        console.log('****************************************************');
        console.log('***** Merchant Connected Account Request send ******');
        console.log('****************************************************');
        let dateTime = moment().unix();
        const clientIp = req.clientIp;
        let dob = moment(req.user.merchantData.dob);

        // let userData = {
        //     country: 'GB',
        //     type: 'custom',
        //     email: req.user.email,
        //     requested_capabilities: ['card_payments', 'transfers'],
        //     business_type: 'company',
        //     company: {
        //         name: req.user.merchantData.name,
        //         phone: req.user.merchantData.phoneNumber,
        //         tax_id: _.trim(req.body.crnNumber),
        //         address: {
        //             line1: req.line1,
        //             line2: req.line2,
        //             postal_code: req.postal_code,
        //             city: req.city,
        //             state: req.state,
        //             country: 'GB'
        //         },
        //         verification: {
        //             document: {
        //                 back: req.stripeBackDoc,
        //                 front: req.stripeFrontDoc
        //             }
        //         }
        //     },
        //     tos_acceptance: {
        //         date: dateTime,
        //         ip: clientIp
        //     },
        //     business_profile: {
        //         mcc: '7392',
        //         name: req.user.merchantData.name,
        //         // product_description: '',
        //         support_phone: req.user.merchantData.phoneNumber,
        //         url: 'Infinity.com',
        //     }
        // };
        let userData = {
            country: 'GB',
            type: 'custom',
            requested_capabilities: ['card_payments', 'transfers'],
            business_type: 'individual',
            individual: {
                first_name: req.user.merchantData.firstName,
                last_name: req.user.merchantData.firstName,
                email: req.user.email,
                phone: req.user.merchantData.phoneNumber,
                dob: {
                    day: dob.get('date'),
                    month: (dob.get('month') + 1),
                    year: dob.get('year')
                },
                address: {
                    line1: req.line1,
                    line2: req.line2,
                    postal_code: req.postal_code,
                    city: req.city,
                    state: req.state,
                    country: 'GB'
                },
                verification: {
                    document: {
                        back: req.stripeBackDoc,
                        front: req.stripeFrontDoc
                    },
                    additional_document: {
                        back: req.stripeBackDoc,
                        front: req.stripeFrontDoc
                    }
                }
            },
            tos_acceptance: {
                date: dateTime,
                ip: clientIp
            },
            business_profile: {
                mcc: '7392',
                name: req.user.merchantData.firstName + ' ' + req.user.merchantData.lastName,
                product_description: 'Home Healthcare Services utilizing a range of skilled and non skilled home Healthcare professionals ',
                support_phone: '+18444463889',
                url: 'Infinity.com',
            }
        };
        let accountId = req.user._id;
        return stripeLib.createConnectedAccount(accountId, userData, (err, cAccount) => {
            if (err) {
                winston.error(err);
                if (err.message == 'Invalid GB postal code') {
                    return next({ msgCode: 1800 });
                }

                if (err.message == 'Must be at least 13 years of age to use Stripe') {
                    return next({ msgCode: 1802 });
                }

                if (err.message == `"${req.user.merchantData.phoneNumber}" is not a valid phone number`) {
                    return next({ msgCode: 11079 });
                }
                return next({ msgCode: 1801 });
            }
            if (cAccount) {
                req.userConnectedAccount = cAccount;
                return next();
            }
        });
    }
};

let addMerchantBankInfo = (req, res, next) => {
    const merchantId = _.trim(req.body.merchantId),
        accountNumber = _.trim(req.body.accountNumber),
        crnNumber = _.trim(req.body.crnNumber),
        routingNumber = _.trim(req.body.routingNumber);

    let updateFields = {
        'merchantData.bankInfo': {
            routingNumber: routingNumber,
            accountNumber: accountNumber,
            crnNumber: crnNumber
        },
        // 'merchantData.isConnectedAccountExists': true
    };

    return accounts.findOneAndUpdate({ _id: merchantId }, { $set: updateFields }, { new: true }).then(bankUpdated => {
        if (bankUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Bank updated successfully.',
                data: {
                    profile: {
                        name: bankUpdated.merchantData.name,
                        phoneNumber: bankUpdated.merchantData.phoneNumber,
                        image: bankUpdated.merchantData.image,
                        address: bankUpdated.merchantData.address,
                        long: bankUpdated.merchantData.currentLocation.coordinates[0],
                        lat: bankUpdated.merchantData.currentLocation.coordinates[1],
                        startHours: bankUpdated.merchantData.startHours,
                        startMinutes: bankUpdated.merchantData.startMinutes,
                        endHours: bankUpdated.merchantData.endHours,
                        endMinutes: bankUpdated.merchantData.endMinutes,
                        timezone: bankUpdated.merchantData.timezone,
                        bankInfo: {
                            accountNumber: bankUpdated.merchantData.bankInfo.accountNumber,
                            routingNumber: bankUpdated.merchantData.bankInfo.routingNumber
                        },
                        bandId: bankUpdated.merchantData.bankId
                    }
                }
            });
        } else {
            throw { msgCode: 10021 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update Profile.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 10021 });
    });
};

let addProductsBulk = (req, res, next) => {
    let categoryId = _.trim(req.body.categoryId),
        productsArray = JSON.parse(req.body.path) || [],
        nameArray = [];

    productsArray = JSON.stringify(productsArray).replace(/\\n|\\r/g, '');
    productsArray = JSON.parse(productsArray);

    if (productsArray.length === 0) {
        return next({ msgCode: 11051 });
    }
    return categories.count({ _id: categoryId }).then(categoryFound => {
        if (categoryFound) {
            asyncLib.forEachSeries(productsArray, (product, itemCb) => {
                if (!product.image) {
                    // product.image = 'https://on-demand-demos.s3-us-west-2.amazonaws.com/Afroqliq/icon-upload-image.svg';
                    // product.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg';

                    product.image = '';

                } else {
                    // let imagePath = product.image.replace(product.image.split('1000X1000/')[1], moment().unix() + parseInt(Math.random() * 10));
                    multer.resizeAndUpload(
                        product.image,
                        product.image.split('1000X1000/')[1],
                        config.aws.s3.productMediumResizeDirectory,
                        config.aws.s3.productSmallResizeDirectory,
                        config.aws.s3.productLargeResizeDirectory
                    );
                    // product.image = imagePath;

                }
                product.isUploadedUsingCSV = true;
                if (product.name && product.price) {
                    product.category = categoryId;
                    product.merchant = req.user._id;
                    if (nameArray.indexOf(product.name) === -1) {
                        nameArray.push(product.name);
                    } else {
                        throw { msgCode: 11055 };
                    }
                } else {
                    throw { msgCode: 11054 };
                }
                itemCb();
            }, (err) => {
                if (err) {
                    return next({ msgCode: 11074 });
                }
            });
            return products.count({ name: { $in: nameArray }, isArchive: false, merchant: req.user._id });
        } else {
            throw { msgCode: 11052 };
        }
    }).then(productsFound => {
        if (productsFound) {
            throw { msgCode: 11013 };
        } else {
            return products.insertMany(productsArray);
        }
    }).then(productsAdded => {
        if (productsAdded.length > 0) {
            categories.update({
                _id: categoryId,
                merchant: req.user._id
            }, { $inc: { productsLinked: productsAdded.length } }).exec();
            accounts.update({ _id: req.user._id }, { $inc: { 'merchantData.productsLinked': productsAdded.length } }).exec();
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Products added successfully.',
                data: {}
            });
        } else {
            console.log('erere')
            throw { msgCode: 11053 };
        }
    }).catch(err => {
        console.log(err);
        logController.createLog('error', 'high', 'adding products bulk.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11053 });
    });

};

let uploadVerificationDocumentImage = (req, res, next) => {
    try {
        multer.resizeAndUpload(
            req.files[0].location,
            req.files[0].key.split('1000X1000/')[1],
            config.aws.s3.verificationDocumentsMediumResizeDirectory,
            config.aws.s3.verificationDocumentsSmallResizeDirectory,
            config.aws.s3.verificationDocumentsLargeResizeDirectory
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Image uploaded successfully.',
            data: { url: req.files[0].location }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 3001 });
    }
};

let updateVerificationDocuments = (req, res, next) => {
    const identityDocumentFront = _.trim(req.body.identityDocumentFront),
        identityDocumentBack = _.trim(req.body.identityDocumentBack) || null;

    let updateObject = {
        identityDocumentFront: identityDocumentFront,
    };

    if (identityDocumentBack) {
        updateObject.identityDocumentBack = identityDocumentBack;
    }

    return accounts.findOneAndUpdate({ _id: req.user._id }, { $set: { 'merchantData.documents': updateObject } }, { new: true }).then(merchantUpdated => {
        if (merchantUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Document added successfully.',
                data: {}
            });
        } else {
            throw { msgCode: 40010 };
        }
    }).catch(err => {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 40010 });
    });
};

let addMerchantAdditionalBankInfo = async (req, res, next) => {
    try {
        let update = {
            'merchantData.bankAdditionalInfo.bankAddress1': req.body.bankAddress1,
            'merchantData.bankAdditionalInfo.bankAddress2': req.body.bankAddress2,
            'merchantData.bankAdditionalInfo.bankCity': req.body.bankCity,
            'merchantData.bankAdditionalInfo.bankEmail': req.body.bankEmail,
            'merchantData.bankAdditionalInfo.bankFirstName': req.body.bankFirstName,
            'merchantData.bankAdditionalInfo.bankJobTitle': req.body.bankJobTitle,
            'merchantData.bankAdditionalInfo.bankLasttName': req.body.bankLasttName,
            'merchantData.bankAdditionalInfo.bankPostalCode': req.body.bankPostalCode,
            'merchantData.bankAdditionalInfo.docBack': req.body.docBack,
            'merchantData.bankAdditionalInfo.docFront': req.body.docFront
        },
            updateBankInfo = await accounts.findOneAndUpdate({ _id: req.user._id }, { $set: update }, { new: true });

        if (!updateBankInfo) {
            return next({ msgCode: 11058 });
        }

        req.updateBankInfo = updateBankInfo;
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Bank additional info added successfully.',
            data: {}
        });

    } catch (err) {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11058 });
    }
};

let fetchMerchantAddress = async (req, res, next) => {
    try {
        let fetchMerchantData = await accounts.findOne({ _id: req.user._id }).lean();
        if (!fetchMerchantData) {
            return next({ msgCode: 11076 });
        }
        let latitude = fetchMerchantData ? fetchMerchantData.merchantData && fetchMerchantData.merchantData.currentLocation && fetchMerchantData.merchantData.currentLocation.coordinates[1] || 0 : 0,
            longitude = fetchMerchantData ? fetchMerchantData.merchantData && fetchMerchantData.merchantData.currentLocation && fetchMerchantData.merchantData.currentLocation.coordinates[0] || 0 : 0;

        if (latitude === 0 && longitude === 0) {
            return next({ msgCode: 11078 });
        }
        let address = await geocoder.reverse({ lat: latitude, lon: longitude });

        if (!address) {
            return next({ msgCode: 11076 });
        }

        let postcode = ukPostcode.fromString(_.trim(address && address[0].zipcode));
        if (postcode.isValid()) {
            req.line1 = address && address[0].formattedAddress || 'Petticoat Tower, Petticoat Square, City of London, London, E1 7EE';
            req.line2 = address && address[0].formattedAddress || 'Petticoat Tower, Petticoat Square, City of London, London, E1 7EE';
            req.postal_code = address && address[0].zipcode || 'E1 7EE';
            req.city = address && address[0].city || 'London';
            req.state = address && address[0].administrativeLevels && address[0].administrativeLevels.level1long || 'Petticoat Square';
        } else {
            req.line1 = 'Petticoat Tower, Petticoat Square, City of London, London, E1 7EE';
            req.line2 = 'Petticoat Tower, Petticoat Square, City of London, London, E1 7EE';
            req.postal_code = 'E1 7EE';
            req.city = 'London';
            req.state = 'Petticoat Square';
        }

        return next();

    } catch (err) {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11076 });
    }
};

let getCatalougeImagesMethod = async (req, res, next) => {
    try {
        let userId = _.trim(req.user._id),
            findMerchantType = await accounts.findOne({ _id: userId }).lean();
        if (!findMerchantType) {
            return next({ msgCode: 11077 });
        }
        let merchantTypeId = findMerchantType && findMerchantType.merchantData && findMerchantType.merchantData.merchantTypeId || '',
            filters = { vendorType: merchantTypeId, isArchive: false };

        if (req.query.searchText && req.query.searchText !== '') {
            let searchText = _.trim(req.query.searchText);
            filters.productName = { $regex: new RegExp(searchText), $options: 'i' };
        }
        let sort = { productName: 1 };
        if (req.query.sortBy && parseInt(req.query.sortBy) === 2) {
            sort = { price: 1 };
        }
        if (req.query.sortBy && parseInt(req.query.sortBy) === 3) {
            sort = { price: -1 };
        }

        let findCatalougeImages = await productCatalouge.find(filters).sort(sort);
        if (!findCatalougeImages) {
            return next({ msgCode: 11077 });
        }
        return responseModule.successResponse(res, {
            success: 1,
            message: 'Catalouge images fetched successfully.',
            data: {
                catalougeImages: findCatalougeImages
            }
        });
    } catch (err) {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11077 });
    }
};

let updateHygieneDocuments = async (req, res, next) => {
    try {
        let vendorId = _.trim(req.user._id),
            firstImage = _.trim(req.body.firstImage) || '',
            secoundImage = _.trim(req.body.secoundImage) || '',
            updateObject = {
                'merchantData.certificates': {
                    firstImage: firstImage,
                    secoundImage: secoundImage
                }
            },
            updtaeDocs = await accounts.findOneAndUpdate({ _id: vendorId }, { $set: updateObject }, { new: true });

        if (!updtaeDocs) {
            return next({ msgCode: 11082 });
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Hygiene images updated successfully.',
            data: {}
        });

    } catch (err) {
        logController.createLog('error', 'high', 'Update verification document.', 'sp', req.user._id, { err }, req.clientIp);
        return next({ msgCode: err.msgCode || 11082 });
    }
};

function unflatten(arr) {
    var tree = [],
        mappedArr = {},
        arrElem,
        mappedElem;

    // First map the nodes of the array to an object -> create a hash table.
    for (var i = 0, len = arr.length; i < len; i++) {
        arrElem = arr[i];
        mappedArr[arrElem._id] = arrElem;
        mappedArr[arrElem._id]['children'] = [];
    }


    for (var id in mappedArr) {
        if (mappedArr.hasOwnProperty(id)) {
            mappedElem = mappedArr[id];
            // If the element is not at the root level, add it to its parent array of children.
            if (mappedElem.parent) {
                mappedArr[mappedElem['parent']]['children'].push(mappedElem);
            }
            // If the element is at the root level, add it to first level elements array.
            else {
                tree.push(mappedElem);
            }
        }
    }
    return tree;
}

function flatten(arr, indent) {
    var mappedArr = [];
    for (var i = 0, len = arr.length; i < len; i++) {
        var arrElem = arr[i];
        var children = arrElem.children;
        arrElem.children = null;
        arrElem.name = indent + arrElem.name;
        mappedArr.push(arrElem);
        if (children) {
            mappedArr.push(...flatten(children, indent + ' -> '));
        }
    }
    return mappedArr;
}

//   const nest = (items, id = null, link = 'parent') =>
//   items
//     .filter(item => item[link] === id)
//     .map(item => ({ ...item, children: nest(items, item.id) }));

let getCategoriesListing = (req, res, next) => {
    const categoryId = _.trim(req.query.categoryId);

    let filters = {
        merchant: req.user._id,
        isArchive: false,
        // isParentCategory: true
    };

    if (categoryId) {
        filters._id = { $nin: [mongoose.Types.ObjectId(categoryId)] }
    }

    let fields = {
        name: 1,
        parent: 1,
        _id: 1,
        position: 1,
    };

    return categories.find(filters, fields).sort({ createdAt: -1 }).lean().then(categoriesFound => {
        var tree = unflatten(categoriesFound);
        var list = flatten(tree, '');
        responseModule.successResponse(res, {
            success: 1,
            message: 'Categories list fetched successfully.',
            data: {
                categories: list
            }
        });
    }).catch(err => {
        logController.createLog('error', 'high', 'Failed to get categories list.', 'merchant', req.user._id, { err }, req.clientIp);
        return next({ msgCode: 11026 });
    });

};

let getWebBannerList = async (req, res, next) => {
    try {
        const offset = parseInt(req.body.offset) || 0,
            limit = parseInt(req.body.limit) || 20,
            searchText = _.trim(req.body.searchText) || '',
            status = parseInt(req.body.status);

        let filters = {
            status: { $eq: status },
            merchantId: req.user._id
        };

        if (searchText !== '') {
            filters.name = { '$regex': searchText, '$options': 'i' };
        }

        let totalRecords = await webBanner.count(filters);
        let webBanners = await webBanner.find(filters).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Web banner list fetched successfully.',
            data: {
                webBanners,
                totalRecords: totalRecords
            }
        });

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11200 });
    }
};

let addWebBanner = async (req, res, next) => {
    try {
        let newWebBanner = {
            // type: parseInt(req.body.type),
            // startDate: parseInt(req.body.startDate),
            // endDate: parseInt(req.body.endDate),
            merchantId: req.user._id,
            url: _.trim(req.body.url),
            status: 1
        };

        const newlyCreatedWebBanner = new webBanner(newWebBanner);

        newlyCreatedWebBanner.save(err => {
            if (err) {
                throw { msgCode: 11201 };
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Web Banner created successfully.',
                    data: { webBanner: newlyCreatedWebBanner }
                });
            }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11201 });
    }
};

let toggleWebBanner = async (req, res, next) => {

    try {
        let updatedFields = {
            status: (req.body.status) ? 1 : 0,
        };

        let isUpdated = await webBanner.findOneAndUpdate({
            _id: _.trim(req.body._id),
            status: { $lt: 2 }
        }, updatedFields, { new: true });

        if (isUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner status updated successfully.',
                data: { isUpdated: true }
            });
        } else {
            return next({ msgCode: 11221 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11221 });
    }
};

let deleteWebBanner = async (req, res, next) => {
    try {
        let updatedFields = {
            status: 3
        };

        let isUpdated = await webBanner.findOneAndUpdate({
            _id: _.trim(req.body._id),
            status: { $lte: 2 }
        }, updatedFields, { new: true });

        if (isUpdated && isUpdated.status === 3) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner deleted successfully.',
                data: { isDeleted: true }
            });
        } else {
            return next({ msgCode: 11222 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11222 });
    }
};

let getWebBannerDetail = async (req, res, next) => {
    try {

        if (!req.params.webBannerId) {
            return next({ msgCode: 11220 });
        }

        let webBannerDetail = await webBanner.findOne({ _id: _.trim(req.params.webBannerId) });

        if (webBannerDetail) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner detail fetched successfully.',
                data: { webBannerDetail: webBannerDetail }
            });
        } else {
            return next({ msgCode: 11224 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11223 });
    }
};

module.exports = {
    addCategory,
    editCategory,
    getLinkedProducts,
    getCategoriesList,
    uploadProductImage,
    addProduct,
    editProduct,
    getProductsList,
    getProductById,
    deleteProduct,
    addPromotion,
    deletePromotion,
    getPromotionsList,
    getCategoryAndPromotionList,
    getMerchantBanks,
    isMerchantConnectedAccountExits,
    isMerchantConnectedAccountExitsOrNot,
    isValidPostalCode,
    uploadMerchantVerificationDocuments,
    uploadMerchantDocuments,
    createStripePerson,
    updateConnectedAccount,
    createMerchantConnectedAccount,
    addMerchantBankInfo,
    addMerchantAdditionalBankInfo,
    addProductsBulk,
    uploadVerificationDocumentImage,
    updateVerificationDocuments,
    fetchMerchantAddress,
    getCatalougeImagesMethod,
    updateHygieneDocuments,
    getCategoriesListing,
    getWebBannerList,
    addWebBanner,
    toggleWebBanner,
    deleteWebBanner,
    getWebBannerDetail,
};
