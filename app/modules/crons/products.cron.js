const winston = require('winston'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    productCSVFiles = mongoose.model('productCSVFiles'),
    productCatalouge = mongoose.model('productCatalouge'),
    merchantTypes = mongoose.model('merchantTypes');

let importProductsCSVFiles = async () => {
    try {
        winston.info('*********************** Product Import Cron Run ********************************');
        let importedCSVFiles = await productCSVFiles.findOne({ isImported: false, isErrorOccurred: false });
        if (importedCSVFiles) {
            try {
                let fileName = importedCSVFiles.csvUrl.split('CSVFiles/');
                const params = {
                    Bucket: 'infinity-basket',
                    Key: 'CSVFiles/' + fileName[1].replace(/\+/g, ' ').replace(/\%20/g, ' ')
                };
                const AWS = require('aws-sdk');
                const csv = require('csvtojson');
                const S3 = new AWS.S3({
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'your-access-key',
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'your-secret-key',
                    region: process.env.AWS_REGION || 'us-east-1'
                });
                const stream = S3.getObject(params).createReadStream();
                // convert csv file (stream) to JSON format data
                const csvFileProducts = await csv().fromStream(stream);
                if (csvFileProducts.length > 0) {
                    for (let i = 0; i < csvFileProducts.length; i++) {
                        try {
                            let newProductCSV = csvFileProducts[i];
                            if (newProductCSV.productName && newProductCSV.url && newProductCSV.vendorType) {
                                let isVendorTypeExists = await merchantTypes.findOne({ name: _.trim(newProductCSV.vendorType) });
                                if (isVendorTypeExists) {
                                    let product = {
                                        productName: _.trim(newProductCSV.productName),
                                        url: _.trim(newProductCSV.url),
                                        vendorType: isVendorTypeExists._id,
                                        description: (newProductCSV.description) ? newProductCSV.description : '',
                                        unit: (newProductCSV.unit) ? _.trim(newProductCSV.unit) : '',
                                        quantityInUnit: (newProductCSV.quantityInUnit) ? parseFloat(newProductCSV.quantityInUnit) : 0,
                                        price: (newProductCSV.price) ? parseFloat(newProductCSV.price) : 0,
                                        dimension: {
                                            width: (newProductCSV.width) ? parseFloat(newProductCSV.width) : 0,
                                            height: (newProductCSV.height) ? parseFloat(newProductCSV.height) : 0
                                        },
                                        weight: (newProductCSV.weight) ? parseFloat(newProductCSV.weight) : 0,
                                        color: (newProductCSV.color) ? newProductCSV.color.split(':') : '',
                                        isArchive: false,
                                        isUploadedUsingCSV: true,
                                        stockAvailability: 0,
                                    };
                                    await new productCatalouge(product).save();
                                } else {
                                    throw new Error("Vendor Name doses't exists.");
                                }
                            } else {
                                throw new Error('Invalid Product Attributes.');
                            }
                        } catch (err) {
                            winston.error(err);
                            await productCSVFiles.updateOne({ _id: importedCSVFiles._id }, {
                                isErrorOccurred: true,
                                errorData: {
                                    errMessage: (err && err.message) ? err.message : 'Error occured while creating product.',
                                    lineNumber: i,
                                    actualError: JSON.stringify(err)
                                }
                            }, { new: true });
                            i = csvFileProducts.length;
                            return null;
                        }
                    }

                    await productCSVFiles.updateOne({ _id: importedCSVFiles._id, isErrorOccurred: false }, { isImported: true });
                }

            } catch (err) {
                winston.error(err);
                await productCSVFiles.updateOne({ _id: importedCSVFiles._id }, {
                    isErrorOccurred: true,
                    errorData: {
                        errMessage: (err && err.message) ? err.message : 'Error occured while reading file data.',
                        actualError: JSON.stringify(err)
                    }
                });
                return null;
            }
        }
    } catch (err) {
        winston.error(err);
    }
};


module.exports = {
    importProductsCSVFiles
};