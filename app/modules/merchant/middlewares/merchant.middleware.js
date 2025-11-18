/**
 * Created by Majid on 5/8/2018.
 */
const winston = require('winston');

let validationResponse = (message, req, next) => {
    return req.getValidationResult().then((result) => {
        if (!result.isEmpty()) {
            let errors = result.array().map((error) => {
                return error.message;
            });
            winston.error(message + errors.join(' && '));
            return next({ msgCode: errors[0] });
        } else {
            return next();
        }
    });
};

let updateVerificationDocumentsValidate = (req, res, next) => {
    // req.assert('identityDocumentTypeId', 40006).notEmpty();
    req.assert('identityDocumentFront', 40007).notEmpty();
    // req.assert('drivingLicenseFront', 40008).notEmpty();

    validationResponse('*************** Update Verification Document Validate *************** ', req, next);
};

let updateHygeneDocumentsValidate = (req, res, next) => {
    // req.assert('identityDocumentTypeId', 40006).notEmpty();
    req.assert('firstImage', 11080).notEmpty();
    req.assert('secoundImage', 11081).notEmpty();
    // req.assert('drivingLicenseFront', 40008).notEmpty();

    validationResponse('*************** Update Verification Document Validate *************** ', req, next);
};

let addCategoryValidate = (req, res, next) => {

    req.assert('name', 11000).notEmpty();

    validationResponse('*************** Add Category Validate *************** ', req, next);
};

let editCategoryValidate = (req, res, next) => {

    req.assert('categoryId', 11003).notEmpty();

    validationResponse('*************** Edit Category Validate *************** ', req, next);
};

let addProductValidate = (req, res, next) => {

    req.assert('name', 11006).notEmpty();
    // req.assert('image', 11007).notEmpty();

    // req.assert('image', 11057).isArray();
    // req.assert('image', 31088).arrayIsNotEmpty();


    req.assert('unit', 11008).notEmpty();
    req.assert('quantityInUnit', 11009).notEmpty();
    req.assert('category', 11010).notEmpty();
    req.assert('stockAvailable', 11011).notEmpty();
    req.assert('price', 11012).notEmpty();

    validationResponse('*************** Add Product Validate *************** ', req, next);
};

let editProductValidate = (req, res, next) => {

    req.assert('productId', 11021).notEmpty();

    validationResponse('*************** Product Id Validate *************** ', req, next);
};

let addPromotionValidate = (req, res, next) => {

    req.assert('label', 11030).notEmpty();
    req.assert('image', 11031).notEmpty();
    req.assert('discountPercentage', 11032).notEmpty();
    req.assert('discountPercentage', 11035).isNumber();
    req.assert('startDate', 11033).notEmpty();
    req.assert('startDate', 11036).isNumber();
    req.assert('endDate', 11034).notEmpty();
    req.assert('endDate', 11036).isNumber();

    validationResponse('*************** Add Promotion Validate *************** ', req, next);
};

let merchantBankInfoValidate = (req, res, next) => {

    // req.assert('bankId', 11046).notEmpty();
    req.assert('accountNumber', 11047).notEmpty();
    req.assert('routingNumber', 11048).notEmpty();
    // req.assert('crnNumber', 11075).notEmpty();
    req.assert('merchantId', 11049).notEmpty();

    validationResponse('*************** Add Bank Validate *************** ', req, next);
};

let merchantBankAdditionalInfoValidate = (req, res, next) => {

    req.assert('bankAddress1', 11060).notEmpty();
    req.assert('bankAddress2', 11061).notEmpty();
    req.assert('bankCity', 11062).notEmpty();
    req.assert('bankEmail', 11063).notEmpty();
    req.assert('bankFirstName', 11064).notEmpty();
    req.assert('bankJobTitle', 11065).notEmpty();
    req.assert('bankLasttName', 11066).notEmpty();
    req.assert('bankPostalCode', 11067).notEmpty();
    req.assert('docBack', 11068).notEmpty();
    req.assert('docFront', 11069).notEmpty();

    validationResponse('*************** Add Additional Bank Validate *************** ', req, next);
};

let addProductsBulkValidate = (req, res, next) => {

    req.assert('categoryId', 11050).notEmpty();

    validationResponse('*************** Add Products Bulk Validate *************** ', req, next);
};

let validatedAddWebBanner = (req, res, next) => {
    // req.assert('type', 11202).notEmpty();
    // req.assert('type', 11203).isNumber();
    // req.assert('startDate', 11206).notEmpty();
    // req.assert('startDate', 11207).isNumber();
    // req.assert('endDate', 11208).notEmpty();
    // req.assert('endDate', 11209).isNumber();
    req.assert('url', 11210).notEmpty();

    validationResponse('*************** Add Web Banner Validation *************** ', req, next);
};

let validateWebBannerId = (req, res, next) => {
    req.assert('_id', 11220).notEmpty();
    validationResponse('*************** Edit Web Banner Validation *************** ', req, next);
};


module.exports = {
    addCategoryValidate,
    updateVerificationDocumentsValidate,
    updateHygeneDocumentsValidate,
    editCategoryValidate,
    addProductValidate,
    editProductValidate,
    addPromotionValidate,
    merchantBankInfoValidate,
    merchantBankAdditionalInfoValidate,
    addProductsBulkValidate,
    validatedAddWebBanner,
    validateWebBannerId
};
