const aws = require('aws-sdk'),
    multer = require('multer'),
    multerS3 = require('multer-s3'),
    request = require('request'),
    fs = require('fs'),
    jimp = require('jimp'),
    winston = require('winston'),
    AWS = require('aws-sdk');

let upload = dirName => {
    const s3 = new aws.S3(config.aws.s3);
    return multer({
        storage: multerS3({
            s3: s3,
            bucket: config.aws.s3.bucket,
            contentType: multerS3.AUTO_CONTENT_TYPE,
            ACL: 'public-read',
            CacheControl: 'max-age=604800',
            cacheControl: 'max-age=604800',
            expiry: '604800',
            metadata: function (req, file, cb) {
                if (file.mimetype !== 'image/jpg' && file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png' && file.mimetype !== 'application/pdf') {
                    cb({msgCode: 20039});
                }
                cb(null, {fieldName: file.fieldname});
            },
            key: function (req, file, cb) {
                let fileName = file.originalname.replace(/[^0-9a-zA-Z.]/g, '');
                let newFileName = dirName + Date.now() + '-' + fileName;
                cb(null, newFileName);
            }
        }),
        limits: {
            files: 5, // allow up to 5 files per request,
            fieldSize: 5 * 1024 * 1024 // 5 MB (max file size)
        },
    });
};

let uploadProductsInCatalouge = dirName => {
    const s3 = new aws.S3(config.aws.s3);
    return multer({
        storage: multerS3({
            s3: s3,
            bucket: config.aws.s3.bucket,
            contentType: multerS3.AUTO_CONTENT_TYPE,
            ACL: 'public-read',
            CacheControl: 'max-age=604800',
            metadata: function (req, file, cb) {
                if (file.mimetype !== 'image/jpg' && file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png' && file.mimetype !== 'application/pdf') {
                    cb({msgCode: 20039});
                }
                cb(null, {fieldName: file.fieldname});
            },
            key: function (req, file, cb) {
                var newFileName = dirName + Date.now() + '-' + file.originalname;
                cb(null, newFileName);
            }
        }),
        // limits: {
        //     files: 5, // allow up to 5 files per request,
        //     fieldSize: 5 * 1024 * 1024 // 2 MB (max file size)
        // },
    });
};

let resizeAndUpload = (imageUrl, imageName, resizeMediumDirectory, resizeSmallDirectory, resizeLargeDirectory) => {

    return new Promise(function (resolve, reject) {
        createTempParentDirectory();

        let resizedFilePath = __dirname + '/../../resized_images/100X100/' + imageName;
        let resizedMediumFilePath = __dirname + '/../../resized_images/300X300/' + imageName;
        let resizedFilePathCompresed = __dirname + '/../../resized_images/1000X1000/' + imageName;

        createTempDirectory('1000X1000');
        createTempDirectory('100X100');
        createTempDirectory('300X300');

        try {
            jimp.read(imageUrl).then(imageToResize => {
                imageToResize.resize(100, jimp.AUTO).quality(100).write(resizedFilePath, function () {
                    uploadResizedImage(resizedFilePath, resizeSmallDirectory, imageName).then(doneUploading => {
                        fs.unlink(resizedFilePath, function () {
                            winston.info('image resized and uploaded to s3 and deleted from directory');
                        });
                    });
                });
            });

            jimp.read(imageUrl).then(imageToResize => {
                imageToResize.resize(300, jimp.AUTO).quality(100).write(resizedMediumFilePath, function () {
                    uploadResizedImage(resizedMediumFilePath, resizeMediumDirectory, imageName).then(doneUploading => {
                        fs.unlink(resizedMediumFilePath, function () {
                            winston.info('image medium resized and uploaded to s3 and deleted from directory');
                        });
                    });
                });
            });

            jimp.read(imageUrl).then(imageToCompress => {
                imageToCompress.quality(30).write(resizedFilePathCompresed, function () {
                    uploadResizedImage(resizedFilePathCompresed, resizeLargeDirectory, imageName).then(doneUploading => {
                        fs.unlink(resizedFilePathCompresed, function () {
                            winston.info('image resized and uploaded to s3 and deleted from directory');
                        });
                    });
                });
            });
        } catch (err) {
            console.log(err);
        }

    });
};

let compressImages = (imageUrl, imageName, compressImages) => {

    return new Promise(function (resolve, reject) {
        createTempParentDirectory();

        let resizedFilePath = __dirname + '/../../compressed_images/256X256/' + imageName;

        createTempDirectory('256X256');

        jimp.read(imageUrl).then(imageToCompress => {
            imageToCompress.quality(15).write(resizedFilePath, function () {
                uploadCompresedImage(resizedFilePath, compressImages, imageName).then(doneUploading => {
                    fs.unlink(resizedFilePath, function () {
                        winston.info('image resized and uploaded to s3 and deleted from directory');
                    });
                });
            });
        });
    });
};

let compressLargeImages = (imageUrl, imageName, compressImages) => {

    return new Promise(function (resolve, reject) {
        createTempParentDirectory();
        let resizedLargeFilePath = __dirname + '/../../large_compressed_images/1000X1000/' + imageName;

        createTempDirectory('1000X1000');

        jimp.read(imageUrl).then(imageToCompress => {
            imageToCompress.quality(15).write(resizedLargeFilePath, function () {
                uploadResizedImage(resizedLargeFilePath, compressImages, imageName).then(doneUploading => {
                    fs.unlink(resizedLargeFilePath, function () {
                        winston.info('image resized and uploaded to s3 and deleted from directory');
                    });
                });
            });
        });
    });
};

let uploadCSVFile = (path, fileName, data) => {
    return new Promise(function (resolve, reject) {
        const s3 = new aws.S3(config.aws.s3);
        s3.upload({
            Bucket: config.aws.s3.bucket,
            Key: path + '/' + fileName,
            Body: data,
            ContentType: 'text/csv',
            ACL: 'public-read'
        }, function (err, response) {
            if (err) {
                reject('Error while uploading CSV file to s3.');
            } else {
                resolve(response);
            }
        });
    });
};

var download = function (uri, filename, callback) {
    return new Promise(function (resolve, reject) {
        request.head(uri, function (err, res, body) {
            console.log('content-type:', res.headers['content-type']);
            console.log('content-length:', res.headers['content-length']);
            request(uri).pipe(fs.createWriteStream(filename)).on('close', callback);
        });
    });
};

let uploadCSV = dirName => {
    const s3 = new aws.S3(config.aws.s3);
    return multer({
        storage: multerS3({
            s3: s3,
            bucket: config.aws.s3.bucket,
            contentType: multerS3.AUTO_CONTENT_TYPE,
            ACL: 'public-read',
            metadata: function (req, file, cb) {
                if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel') {
                    cb(null, {fieldName: file.fieldname});
                } else {
                    cb({msgCode: 20055});
                }
            },
            key: function (req, file, cb) {
                let fileName = file.originalname.replace(/[^\w\s]/gi, '').replace(/\s/g, '');
                let newFileName = dirName + '/' + Date.now() + '-' + fileName;
                cb(null, newFileName);
            }
        }),
        limits: {
            files: 1, // allow up to 5 files per request,
            fieldSize: 50 * 1024 * 1024 // 50 MB (max file size)
        },
    });
};

let uploadVideo = dirName => {
    const s3 = new aws.S3(config.aws.s3);
    return multer({
        storage: multerS3({
            s3: s3,
            bucket: config.aws.s3.bucket,
            contentType: multerS3.AUTO_CONTENT_TYPE,
            ACL: 'public-read',
            CacheControl: 'max-age=604800',
            cacheControl: 'max-age=604800',
            expiry: '604800',
            metadata: function (req, file, cb) {
                if (file.mimetype.indexOf('video/') === -1) {
                    cb({msgCode: 20056});
                }
                cb(null, {fieldName: file.fieldname});
            },
            key: function (req, file, cb) {
                let fileName = file.originalname.replace(/[^\w\s]/gi, '').replace(/\s/g, '');
                let newFileName = dirName + '/' + Date.now() + '-' + fileName;
                cb(null, newFileName);
            }
        }),
        limits: {
            files: 1, // allow up to 5 files per request,
            fieldSize: 50 * 1024 * 1024 // 50 MB (max file size)
        },
    });
};


module.exports = {
    upload,
    uploadProductsInCatalouge,
    resizeAndUpload,
    compressImages,
    compressLargeImages,
    uploadCSVFile,
    download,
    uploadCSV,
    uploadVideo,
};

function createTempParentDirectory() {
    if (!fs.existsSync(__dirname + '/../../resized_images/')) {
        fs.mkdirSync(__dirname + '/../../resized_images/');
    }
}

function createTempDirectory(dimensions) {
    if (!fs.existsSync(__dirname + '/../../resized_images/' + dimensions)) {
        fs.mkdirSync(__dirname + '/../../resized_images/' + dimensions);
    }
}


// eslint-disable-next-line no-unused-vars
function removeTempParentDirectory() {
    if (fs.existsSync(__dirname + '/../../resized_images/')) {
        fs.rmdirSync(__dirname + '/../../resized_images/');
    }
}

function uploadResizedImage(resizedFilePath, path, fileName) {
    return new Promise(function (resolve, reject) {
        console.log('resizedFilePath', resizedFilePath);
        console.log('path', path);
        console.log('fileName', fileName);
        fs.readFile(resizedFilePath, function (err, data) {
            if (err) {
                console.log(err);
                reject('Error in resizing images.');
            } else {
                AWS.config.update({
                    accessKeyId: config.aws.s3.accessKeyId,
                    secretAccessKey: config.aws.s3.secretAccessKey,
                    region: config.aws.s3.region
                });

                var s3 = new AWS.S3({params: {Bucket: config.aws.s3.bucket}});

                var params = {
                    Key: path + fileName,
                    Body: data,
                    ACL: 'public-read',
                    ContentEncoding: 'base64',
                    ContentType: 'image/jpeg',
                    CacheControl: 'max-age=604800'
                };

                // var s3Data = s3.putObject(params).promise();

                s3.putObject(params, function (err) {
                    if (err) {
                        console.log(err);
                        winston.log('info', 'error uploading resisezed image to s3');
                        reject('Error in uploading resized images.');
                    } else {
                        winston.log('info', 'resized image upload to s3');
                        resolve();
                    }
                });
            }
        });
    });
}

function uploadCompresedImage(resizedFilePath, path, fileName) {
    return new Promise(function (resolve, reject) {
        console.log('Resized filre===', resizedFilePath, fileName);
        fs.readFile(resizedFilePath, function (err, data) {
            if (err) {
                console.log(err);
                reject('Error in resizing images.');
            } else {
                AWS.config.update({
                    accessKeyId: config.aws.s3.accessKeyId,
                    secretAccessKey: config.aws.s3.secretAccessKey,
                    region: config.aws.s3.region
                });

                var s3 = new AWS.S3({params: {Bucket: config.aws.s3.bucket}});

                var params = {
                    Key: fileName,
                    Body: data,
                    ACL: 'public-read',
                    ContentEncoding: 'base64',
                    ContentType: 'image/jpeg',
                    CacheControl: 'max-age=604800'
                };

                s3.putObject(params, function (err) {
                    if (err) {
                        console.log(err);
                        winston.log('info', 'error uploading resisezed image to s3');
                        reject('Error in uploading resized images.');
                    } else {
                        winston.log('info', 'resized image upload to s3');
                        resolve();
                    }
                });
            }
        });
    });
}
