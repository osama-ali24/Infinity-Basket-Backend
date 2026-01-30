const multer = require('multer'),
    request = require('request'),
    fs = require('fs'),
    path = require('path'),
    jimp = require('jimp'),
    winston = require('winston');

let upload = dirName => {
    // Create upload directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../uploads', dirName);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadDir);
        },
        filename: function (req, file, cb) {
            let fileName = file.originalname.replace(/[^0-9a-zA-Z.]/g, '');
            let newFileName = Date.now() + '-' + fileName;
            cb(null, newFileName);
        }
    });

    return multer({
        storage: storage,
        limits: {
            files: 5, // allow up to 5 files per request
            fieldSize: 5 * 1024 * 1024 // 5 MB (max file size)
        },
        fileFilter: function (req, file, cb) {
            // Validate file types (images and PDFs only)
            if (file.mimetype !== 'image/jpg' && file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png' && file.mimetype !== 'application/pdf') {
                return cb({msgCode: 20039});
            }
            cb(null, true);
        }
    });
};

let uploadProductsInCatalouge = dirName => {
    // Create upload directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../uploads', dirName);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadDir);
        },
        filename: function (req, file, cb) {
            var newFileName = Date.now() + '-' + file.originalname;
            cb(null, newFileName);
        }
    });

    return multer({
        storage: storage,
        fileFilter: function (req, file, cb) {
            // Validate file types (images and PDFs only)
            if (file.mimetype !== 'image/jpg' && file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png' && file.mimetype !== 'application/pdf') {
                return cb({msgCode: 20039});
            }
            cb(null, true);
        }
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
        const uploadDir = global.uploadDir || __dirname + '/../uploads';
        const filePath = uploadDir + '/' + path + '/' + fileName;
        
        // Create directory structure if it doesn't exist
        const dir = filePath.substring(0, filePath.lastIndexOf('/'));
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFile(filePath, data, (err) => {
            if (err) {
                winston.error('Error while uploading CSV file to disk:', err);
                reject('Error while uploading CSV file.');
            } else {
                const fileUrl = `/uploads/${path}/${fileName}`;
                resolve({
                    Location: fileUrl,
                    Key: `${path}/${fileName}`
                });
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
    // Create upload directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../uploads', dirName);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadDir);
        },
        filename: function (req, file, cb) {
            let fileName = file.originalname.replace(/[^\w\s]/gi, '').replace(/\s/g, '');
            let newFileName = Date.now() + '-' + fileName;
            cb(null, newFileName);
        }
    });

    return multer({
        storage: storage,
        limits: {
            files: 1, // allow up to 1 file per request
            fieldSize: 50 * 1024 * 1024 // 50 MB (max file size)
        },
        fileFilter: function (req, file, cb) {
            if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel') {
                cb(null, true);
            } else {
                cb({msgCode: 20055});
            }
        }
    });
};

let uploadVideo = dirName => {
    // Create upload directory if it doesn't exist
    const uploadDir = path.join(__dirname, '../uploads', dirName);
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, uploadDir);
        },
        filename: function (req, file, cb) {
            let fileName = file.originalname.replace(/[^\w\s]/gi, '').replace(/\s/g, '');
            let newFileName = Date.now() + '-' + fileName;
            cb(null, newFileName);
        }
    });

    return multer({
        storage: storage,
        limits: {
            files: 1, // allow up to 1 file per request
            fieldSize: 50 * 1024 * 1024 // 50 MB (max file size)
        },
        fileFilter: function (req, file, cb) {
            if (file.mimetype.indexOf('video/') === -1) {
                return cb({msgCode: 20056});
            }
            cb(null, true);
        }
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
                const uploadDir = global.uploadDir || __dirname + '/../uploads';
                const filePath = uploadDir + '/' + path + fileName;
                
                // Create directory structure if it doesn't exist
                const dir = filePath.substring(0, filePath.lastIndexOf('/'));
                if (!fs.existsSync(dir)) {
                    fs.mkdirSync(dir, { recursive: true });
                }

                fs.writeFile(filePath, data, (writeErr) => {
                    if (writeErr) {
                        console.log(writeErr);
                        winston.log('info', 'error uploading resized image to disk');
                        reject('Error in uploading resized images.');
                    } else {
                        winston.log('info', 'resized image uploaded to disk');
                        resolve({
                            Location: `/uploads/${path}${fileName}`,
                            Key: `${path}${fileName}`
                        });
                    }
                });
            }
        });
    });
}

function uploadCompresedImage(resizedFilePath, path, fileName) {
    return new Promise(function (resolve, reject) {
        console.log('Resized file===', resizedFilePath, fileName);
        fs.readFile(resizedFilePath, function (err, data) {
            if (err) {
                console.log(err);
                reject('Error in resizing images.');
            } else {
                const uploadDir = global.uploadDir || __dirname + '/../uploads';
                const filePath = uploadDir + '/' + path + fileName;
                
                // Create directory structure if it doesn't exist
                const dir = filePath.substring(0, filePath.lastIndexOf('/'));
                if (!fs.existsSync(dir)) {
                    fs.mkdirSync(dir, { recursive: true });
                }

                fs.writeFile(filePath, data, (writeErr) => {
                    if (writeErr) {
                        console.log(writeErr);
                        winston.log('info', 'error uploading compressed image to disk');
                        reject('Error in uploading compressed images.');
                    } else {
                        winston.log('info', 'compressed image uploaded to disk');
                        resolve({
                            Location: `/uploads/${path}${fileName}`,
                            Key: `${path}${fileName}`
                        });
                    }
                });
            }
        });
    });
}
