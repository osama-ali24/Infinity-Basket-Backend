/**
 * File Upload Helper for Hostinger Migration
 * Provides utility functions for managing file uploads
 * Usage: const uploadHelper = require('./uploadHelper');
 */

const fs = require('fs');
const path = require('path');
const winston = require('winston');

const uploadDir = path.join(__dirname, '../uploads');

/**
 * Ensure upload directory structure exists
 */
const ensureUploadDirectories = () => {
    const directories = [
        'merchantTypeImages/100X100',
        'merchantTypeImages/300X300',
        'merchantTypeImages/1000X1000',
        'merchantImages/100X100',
        'merchantImages/300X300',
        'merchantImages/1000X1000',
        'productImages/100X100',
        'productImages/300X300',
        'productImages/1000X1000',
        'profileImages/100X100',
        'profileImages/300X300',
        'profileImages/1000X1000',
        'verificationDocuments/100X100',
        'verificationDocuments/300X300',
        'verificationDocuments/1000X1000',
        'general/100X100',
        'general/300X300',
        'general/1000X1000',
        'receipt/100X100',
        'receipt/300X300',
        'receipt/1000X1000',
        'CSVFiles',
        'productCatalouge',
        'promoImages/1000X1000',
        'promoImages/100X100',
        'promoImages/300X300',
        'promoImages/370X140',
        'bannerDirectory'
    ];

    directories.forEach(dir => {
        const fullPath = path.join(uploadDir, dir);
        if (!fs.existsSync(fullPath)) {
            fs.mkdirSync(fullPath, { recursive: true });
            winston.info(`Created upload directory: ${dir}`);
        }
    });
};

/**
 * Get file URL from file path
 * @param {string} filePath - Relative file path from uploads directory
 * @param {string} baseUrl - Base URL (e.g., https://yourdomain.com)
 * @returns {string} Full file URL
 */
const getFileUrl = (filePath, baseUrl = config.storage.baseUrl) => {
    // Remove leading/trailing slashes
    const cleanPath = filePath.replace(/^\/|\/$/g, '');
    return `${baseUrl}/uploads/${cleanPath}`;
};

/**
 * Get storage statistics
 * @returns {object} Storage info including total size and file count
 */
const getStorageStats = () => {
    let totalSize = 0;
    let fileCount = 0;

    const walkDir = (dir) => {
        try {
            const files = fs.readdirSync(dir);
            files.forEach(file => {
                const filePath = path.join(dir, file);
                const stats = fs.statSync(filePath);

                if (stats.isDirectory()) {
                    walkDir(filePath);
                } else {
                    fileCount++;
                    totalSize += stats.size;
                }
            });
        } catch (err) {
            winston.error(`Error reading directory ${dir}:`, err);
        }
    };

    walkDir(uploadDir);

    return {
        totalSize: (totalSize / (1024 * 1024)).toFixed(2) + ' MB', // Convert to MB
        fileCount: fileCount,
        uploadDir: uploadDir
    };
};

/**
 * Delete a file from uploads directory
 * @param {string} filePath - Relative file path from uploads directory
 * @returns {boolean} True if deleted, false if error
 */
const deleteFile = (filePath) => {
    try {
        const fullPath = path.join(uploadDir, filePath);
        
        // Security check: prevent directory traversal
        if (!fullPath.startsWith(uploadDir)) {
            winston.warn(`Security: Attempted directory traversal - ${fullPath}`);
            return false;
        }

        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            winston.info(`Deleted file: ${filePath}`);
            return true;
        } else {
            winston.warn(`File not found: ${filePath}`);
            return false;
        }
    } catch (err) {
        winston.error(`Error deleting file ${filePath}:`, err);
        return false;
    }
};

/**
 * Clean up old files from a specific directory
 * @param {string} dirPath - Directory path relative to uploads
 * @param {number} ageInDays - Delete files older than this many days
 * @returns {object} Cleanup statistics
 */
const cleanupOldFiles = (dirPath, ageInDays = 30) => {
    const fullPath = path.join(uploadDir, dirPath);
    let deletedCount = 0;
    let deletedSize = 0;
    const now = Date.now();
    const ageInMs = ageInDays * 24 * 60 * 60 * 1000;

    try {
        if (!fs.existsSync(fullPath)) {
            return { deletedCount: 0, deletedSize: 0, error: 'Directory not found' };
        }

        const files = fs.readdirSync(fullPath);
        
        files.forEach(file => {
            const filePath = path.join(fullPath, file);
            const stats = fs.statSync(filePath);

            if (stats.isFile() && (now - stats.mtime.getTime()) > ageInMs) {
                try {
                    deletedSize += stats.size;
                    fs.unlinkSync(filePath);
                    deletedCount++;
                } catch (err) {
                    winston.error(`Failed to delete: ${filePath}`, err);
                }
            }
        });

        winston.info(`Cleanup: Deleted ${deletedCount} files (${(deletedSize / (1024 * 1024)).toFixed(2)} MB) older than ${ageInDays} days from ${dirPath}`);
        
        return {
            deletedCount: deletedCount,
            deletedSize: (deletedSize / (1024 * 1024)).toFixed(2) + ' MB'
        };
    } catch (err) {
        winston.error(`Error during cleanup of ${dirPath}:`, err);
        return { error: err.message };
    }
};

/**
 * Get list of files in a directory
 * @param {string} dirPath - Directory path relative to uploads
 * @param {string} baseUrl - Base URL for constructing file URLs
 * @returns {array} Array of file objects with metadata
 */
const listFiles = (dirPath, baseUrl = config.storage.baseUrl) => {
    const fullPath = path.join(uploadDir, dirPath);
    const files = [];

    try {
        if (!fs.existsSync(fullPath)) {
            return files;
        }

        const dirContents = fs.readdirSync(fullPath);

        dirContents.forEach(file => {
            const filePath = path.join(fullPath, file);
            const stats = fs.statSync(filePath);

            if (stats.isFile()) {
                files.push({
                    name: file,
                    size: (stats.size / 1024).toFixed(2) + ' KB',
                    sizeBytes: stats.size,
                    uploadedAt: new Date(stats.birthtime),
                    url: `${baseUrl}/uploads/${dirPath}/${file}`
                });
            }
        });

        return files;
    } catch (err) {
        winston.error(`Error listing files in ${dirPath}:`, err);
        return [];
    }
};

/**
 * Verify file integrity
 * @param {string} filePath - File path relative to uploads
 * @returns {object} File verification info
 */
const verifyFile = (filePath) => {
    const fullPath = path.join(uploadDir, filePath);

    try {
        if (!fs.existsSync(fullPath)) {
            return { exists: false, error: 'File not found' };
        }

        const stats = fs.statSync(fullPath);
        
        return {
            exists: true,
            path: filePath,
            size: (stats.size / 1024).toFixed(2) + ' KB',
            sizeBytes: stats.size,
            isFile: stats.isFile(),
            isDirectory: stats.isDirectory(),
            createdAt: new Date(stats.birthtime),
            modifiedAt: new Date(stats.mtime),
            accessible: true
        };
    } catch (err) {
        winston.error(`Error verifying file ${filePath}:`, err);
        return { exists: false, error: err.message };
    }
};

module.exports = {
    ensureUploadDirectories,
    getFileUrl,
    getStorageStats,
    deleteFile,
    cleanupOldFiles,
    listFiles,
    verifyFile,
    uploadDir
};

// Initialize directories when module is loaded
ensureUploadDirectories();
