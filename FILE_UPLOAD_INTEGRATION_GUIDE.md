# File Upload Integration Guide

## Quick Start

### 1. In Your Route Handlers

```javascript
const { upload, uploadCSV, uploadVideo } = require('../../config/multer');
const uploadHelper = require('../../config/uploadHelper');

// Example: Product image upload
router.post('/upload-product-image', upload('productImages'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    
    // File is saved at: uploads/productImages/{timestamp}-{filename}
    const fileUrl = uploadHelper.getFileUrl(`productImages/${req.file.filename}`);
    
    res.json({
        success: true,
        filename: req.file.filename,
        url: fileUrl
    });
});

// Example: CSV upload
router.post('/upload-csv', uploadCSV('CSVFiles'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No CSV file uploaded' });
    }
    
    const fileUrl = uploadHelper.getFileUrl(`CSVFiles/${req.file.filename}`);
    
    res.json({
        success: true,
        filename: req.file.filename,
        url: fileUrl
    });
});

// Example: Video upload
router.post('/upload-video', uploadVideo('videos'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No video file uploaded' });
    }
    
    const fileUrl = uploadHelper.getFileUrl(`videos/${req.file.filename}`);
    
    res.json({
        success: true,
        filename: req.file.filename,
        url: fileUrl
    });
});
```

### 2. Image Resizing and Uploading

```javascript
const { resizeAndUpload } = require('../../config/multer');

// Resize an image and upload to different sizes
await resizeAndUpload(
    imageUrl,                                    // URL or local path to image
    imageName,                                   // e.g., 'product-123.jpg'
    'productImages/300X300/',                    // Medium size directory
    'productImages/100X100/',                    // Small size directory
    'productImages/1000X1000/'                   // Large size directory
);
```

### 3. Using Upload Helper Functions

```javascript
const uploadHelper = require('../../config/uploadHelper');

// Get storage statistics
const stats = uploadHelper.getStorageStats();
console.log(`Total storage: ${stats.totalSize}, Files: ${stats.fileCount}`);

// Get file URL for display
const url = uploadHelper.getFileUrl('productImages/1234567890-image.jpg');
// Output: https://yourdomain.com/uploads/productImages/1234567890-image.jpg

// List files in a directory
const files = uploadHelper.listFiles('productImages');

// Verify file exists
const fileInfo = uploadHelper.verifyFile('productImages/1234567890-image.jpg');
if (fileInfo.exists) {
    console.log(`File size: ${fileInfo.size}`);
}

// Delete a file
const deleted = uploadHelper.deleteFile('productImages/old-image.jpg');

// Clean up old files (older than 30 days)
const cleanup = uploadHelper.cleanupOldFiles('CSVFiles', 30);
console.log(`Deleted: ${cleanup.deletedCount} files`);
```

## Available Upload Directories

| Directory | Usage | Multer Function |
|-----------|-------|-----------------|
| `merchantTypeImages/` | Merchant type logos | `upload('merchantTypeImages')` |
| `merchantImages/` | Merchant profile images | `upload('merchantImages')` |
| `productImages/` | Product images | `upload('productImages')` |
| `profileImages/` | User profile pictures | `upload('profileImages')` |
| `verificationDocuments/` | ID/verification docs | `upload('verificationDocuments')` |
| `general/` | Generic images | `upload('general')` |
| `receipt/` | Receipt images | `upload('receipt')` |
| `CSVFiles/` | Data imports | `uploadCSV('CSVFiles')` |
| `productCatalouge/` | Bulk product data | `uploadProductsInCatalouge('productCatalouge')` |
| `promoImages/` | Promotional images | `upload('promoImages')` |
| `bannerDirectory/` | Banner images | `upload('bannerDirectory')` |

Each directory has subdirectories for sizes:
- `100X100/` - Small thumbnail
- `300X300/` - Medium
- `1000X1000/` - Large

## Example Controller Implementation

```javascript
// merchant.controller.js
const { upload, resizeAndUpload } = require('../../../config/multer');
const uploadHelper = require('../../../config/uploadHelper');

exports.uploadMerchantImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ 
                msgCode: 20001, 
                message: 'No file uploaded' 
            });
        }

        // Save original file info
        const originalFileName = req.file.filename;
        const merchantId = req.params.merchantId;
        
        // Resize and upload to multiple sizes
        await resizeAndUpload(
            req.file.path,  // Temp file location
            originalFileName,
            `${uploadHelper.uploadDir}/merchantImages/300X300/`,
            `${uploadHelper.uploadDir}/merchantImages/100X100/`,
            `${uploadHelper.uploadDir}/merchantImages/1000X1000/`
        );

        // Get URLs for all sizes
        const urls = {
            small: uploadHelper.getFileUrl(`merchantImages/100X100/${originalFileName}`),
            medium: uploadHelper.getFileUrl(`merchantImages/300X300/${originalFileName}`),
            large: uploadHelper.getFileUrl(`merchantImages/1000X1000/${originalFileName}`)
        };

        // Update database
        await Merchant.findByIdAndUpdate(merchantId, { imageUrl: urls.large });

        res.json({
            success: true,
            urls: urls
        });
    } catch (error) {
        res.status(500).json({ 
            msgCode: 20002, 
            message: 'Image upload failed' 
        });
    }
};
```

## Error Handling

```javascript
router.post('/upload', upload('productImages'), (req, res) => {
    // Multer error handling
    if (req.file && req.file.error) {
        return res.status(400).json({ 
            error: 'File size too large' 
        });
    }

    if (!req.file) {
        return res.status(400).json({ 
            error: 'No file provided' 
        });
    }

    const fileUrl = uploadHelper.getFileUrl(`productImages/${req.file.filename}`);
    
    res.json({
        success: true,
        url: fileUrl
    });
});
```

## Security Best Practices

✅ **Enabled in This Setup**:
- File type validation (MIME type checking)
- File size limits (configurable per upload type)
- Filename sanitization
- Directory traversal protection

⚠️ **Additional Recommendations**:
1. Scan uploaded files with antivirus (for production)
2. Store uploads outside public root for sensitive files
3. Implement rate limiting on upload endpoints
4. Log all upload activities
5. Validate file contents (not just MIME type)

## File Access from Frontend

```javascript
// React/Vue example
const imageUrl = 'https://yourdomain.com/uploads/productImages/1234567890-product.jpg';

// Direct use in HTML
<img src={imageUrl} alt="Product" />

// Or with error handling
<img 
    src={imageUrl} 
    alt="Product"
    onError={() => console.log('Image failed to load')}
/>
```

## Database Schema Example

```javascript
// Product model
const productSchema = new Schema({
    name: String,
    images: {
        small: String,      // 100x100
        medium: String,     // 300x300
        large: String       // 1000x1000
    },
    uploadedAt: {
        type: Date,
        default: Date.now
    }
});

// Example save
product.images = {
    small: 'https://yourdomain.com/uploads/productImages/100X100/...',
    medium: 'https://yourdomain.com/uploads/productImages/300X300/...',
    large: 'https://yourdomain.com/uploads/productImages/1000X1000/...'
};
```

## Troubleshooting Common Issues

### Issue: "ENOENT: no such file or directory"
```javascript
// Solution: Use uploadHelper to ensure directories exist
const uploadHelper = require('../config/uploadHelper');
uploadHelper.ensureUploadDirectories();  // Call on app startup
```

### Issue: File not accessible at URL
```javascript
// Check if file exists
const fileInfo = uploadHelper.verifyFile('productImages/filename.jpg');
console.log(fileInfo);

// Verify Express is serving the /uploads route
// Check config/express.js has: app.use('/uploads', express.static(uploadsDir));
```

### Issue: Upload returns 413 Payload Too Large
```javascript
// Increase body parser limit in config/express.js
app.use(bodyParser.json({ limit: '100mb' }));
app.use(bodyParser.urlencoded({ limit: '100mb', extended: true }));
```

## Cron Job for Cleanup

Add to your scheduler:

```javascript
// config/scheduler.js
const uploadHelper = require('./uploadHelper');

// Clean up old CSV files weekly
schedule.scheduleJob('0 0 * * 0', () => {  // Every Sunday at midnight
    const result = uploadHelper.cleanupOldFiles('CSVFiles', 7);  // 7 days old
    winston.info('CSV cleanup completed:', result);
});

// Monitor disk space daily
schedule.scheduleJob('0 9 * * *', () => {  // Every day at 9 AM
    const stats = uploadHelper.getStorageStats();
    winston.info('Storage stats:', stats);
    
    // Alert if storage > 80% (adjust threshold as needed)
    // Implement your alert logic here
});
```

## Production Deployment

1. **Set correct baseUrl in config**:
   ```json
   {
       "storage": {
           "baseUrl": "https://yourdomain.com"
       }
   }
   ```

2. **Create uploads directory with permissions**:
   ```bash
   mkdir -p uploads
   chmod 755 uploads
   chown www-data:www-data uploads  # If using Apache/Nginx
   ```

3. **Set up backup**:
   ```bash
   # Daily backup of uploads directory
   tar -czf /backups/uploads-$(date +%Y%m%d).tar.gz uploads/
   ```

4. **Monitor disk usage**:
   ```bash
   du -sh uploads/
   df -h
   ```

---

For more information, see `HOSTINGER_MIGRATION_GUIDE.md` and `MIGRATION_CHECKLIST.md`
