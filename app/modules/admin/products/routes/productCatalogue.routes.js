const productCatalogueController = require('../controllers/productCatalogue.controller'),
    passport = require('../../../../../config/passport'),
    multer = require('../../../../../config/multer'),
    commonLib = require('../../../globals/global.library'),
    uploadProductCSVFile = multer.uploadCSV(config.aws.s3.CSVFiles);


module.exports = (app, version) => {
    let moduleName = '/admin';

    app.post(
        version + moduleName + '/product/catalogue/csv/upload',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        uploadProductCSVFile.array('fileUrl', 1),
        productCatalogueController.addProductCSVURL
    );

    app.post(
        version + moduleName + '/product/catalogue/csv/files',
        passport.isAuthenticated,
        commonLib.fetchIPAdress,
        productCatalogueController.getProductsCSVFilesListing,
    );

};