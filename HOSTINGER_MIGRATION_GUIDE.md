# AWS S3 to Hostinger Migration Guide

## Overview
Your application has been successfully migrated from AWS S3 to local file storage, which is compatible with Hostinger hosting.

## Changes Made

### 1. **multer.js Configuration** (`config/multer.js`)
   - **Removed**: `aws-sdk`, `multer-s3` dependencies and AWS S3 initialization
   - **Added**: Local disk storage using `multer.diskStorage()`
   - **Upload directories**: All files now store in `/uploads` directory with subdirectories
   - **Functions updated**:
     - `upload()` - General file uploads
     - `uploadProductsInCatalouge()` - Product catalog uploads
     - `uploadCSV()` - CSV file uploads
     - `uploadVideo()` - Video file uploads
     - `uploadResizedImage()` - Resized image uploads
     - `uploadCompresedImage()` - Compressed image uploads
     - `uploadCSVFile()` - Direct CSV file upload

### 2. **Configuration Files**
   - **development.json**: Replaced AWS S3 config with local storage config
   - **production.json**: Updated with Hostinger-compatible storage settings
   - **staging.json**: Updated with staging domain URL

   **New config structure**:
   ```json
   "storage": {
       "type": "local",
       "uploadDir": "/uploads",
       "baseUrl": "https://yourdomain.com/uploads"
   }
   ```

### 3. **Express.js Setup** (`config/express.js`)
   - **Added**: Static file serving for `/uploads` directory
   - **Auto-creates**: uploads directory if it doesn't exist
   - **Accessible**: Files will be served at `http://yourdomain.com/uploads/path/to/file`

## File Structure After Migration

```
project-root/
├── uploads/                    # New uploads directory
│   ├── merchantTypeImages/
│   ├── merchantImages/
│   ├── productImages/
│   ├── profileImages/
│   ├── CSVFiles/
│   ├── productCatalouge/
│   ├── promoImages/
│   ├── bannerDirectory/
│   └── ... (other directories)
├── config/
│   └── multer.js              # Updated
├── public/
└── ... (other directories)
```

## Setup Instructions for Hostinger

### Step 1: Remove AWS Dependencies (Optional)
If you're not using AWS for other services (SNS, etc.), you can remove the aws-sdk:

```bash
npm uninstall aws-sdk multer-s3
```

### Step 2: Update Environment Configuration

**For Production** (`config/env/production.json`):
```json
"storage": {
    "type": "local",
    "uploadDir": "/uploads",
    "baseUrl": "https://yourdomain.com/uploads"
}
```

Replace `yourdomain.com` with your actual Hostinger domain.

**For Staging** (`config/env/staging.json`):
```json
"storage": {
    "type": "local",
    "uploadDir": "/uploads",
    "baseUrl": "https://staging.yourdomain.com/uploads"
}
```

### Step 3: Ensure Uploads Directory Permission

Make sure the uploads directory has proper write permissions on your Hostinger server:

```bash
chmod -R 755 uploads/
```

### Step 4: Set Up CDN (Optional)

For better performance with large files, consider:
- Hostinger's built-in CDN
- Using a reverse proxy to cache files
- Compressing images before storage

## File Access URLs

After migration, files will be accessed via URLs like:

```
http://yourdomain.com/uploads/productImages/1000X1000/1234567890-image.jpg
http://yourdomain.com/uploads/profileImages/300X300/1234567890-profile.jpg
http://yourdomain.com/uploads/CSVFiles/1234567890-data.csv
```

## Database Migration

**Important**: You need to update any file URLs stored in your database:

**Before**:
```
https://s3.amazonaws.com/bucket-name/productImages/image.jpg
```

**After**:
```
https://yourdomain.com/uploads/productImages/image.jpg
```

Run a script to update existing URLs:

```javascript
// Example MongoDB update (run once)
db.collection('products').updateMany(
    { imageUrl: { $regex: /s3.amazonaws.com/ } },
    [{
        $set: {
            imageUrl: {
                $replaceAll: {
                    input: "$imageUrl",
                    find: "https://s3.amazonaws.com/bucket-name/",
                    replacement: "https://yourdomain.com/uploads/"
                }
            }
        }
    }]
);
```

## Disk Storage Considerations

### Advantages
- ✅ No additional cloud costs
- ✅ Simpler configuration
- ✅ Faster local access
- ✅ Easier deployment on Hostinger

### Limitations
- ⚠️ Limited by server disk space
- ⚠️ No built-in redundancy (backup regularly)
- ⚠️ Single server (not scalable for multiple servers)
- ⚠️ Slower than CDN for many concurrent downloads

### Recommendations
1. **Regular backups**: Set up automated backups for the `/uploads` directory
2. **Disk monitoring**: Monitor disk usage on Hostinger
3. **File cleanup**: Implement periodic cleanup for old/unused files
4. **Caching headers**: Already configured with `Cache-Control: max-age=7200`

## Troubleshooting

### Issue: "EACCES: permission denied" when uploading
**Solution**: 
```bash
chmod 755 uploads/
```

### Issue: Large uploads fail
**Solution**: Check Hostinger's upload limits and ensure:
- Node.js `bodyParser` limits match your needs (currently set to 50MB)
- Increase in `express.js` if needed

### Issue: Files not accessible after upload
**Solution**:
1. Verify `/uploads` directory is in the correct path
2. Check Express.js is correctly serving the `/uploads` route
3. Verify file permissions: `chmod 644 uploads/*/*`

## Alternative: Hostinger Object Storage (Optional)

If you need S3-compatible storage with Hostinger, you can use their Object Storage service:

1. Enable Object Storage in Hostinger dashboard
2. Get Access Key and Secret Key
3. Create a new adapter using AWS SDK with Hostinger endpoints
4. Update multer.js to use S3 storage with Hostinger credentials

Contact Hostinger support for their S3-compatible endpoints and credentials.

## File Cleanup

The application already handles temporary resized image cleanup. For additional cleanup:

```javascript
// Add to cron jobs to clean old files periodically
const fs = require('fs');
const path = require('path');

function cleanOldFiles(directoryPath, ageInDays = 30) {
    const now = Date.now();
    const ageInMs = ageInDays * 24 * 60 * 60 * 1000;
    
    fs.readdirSync(directoryPath).forEach(file => {
        const filePath = path.join(directoryPath, file);
        const stats = fs.statSync(filePath);
        
        if (now - stats.mtime.getTime() > ageInMs) {
            fs.unlinkSync(filePath);
        }
    });
}
```

## Testing Upload Endpoints

After deploying to Hostinger, test with:

```bash
curl -X POST http://yourdomain.com/api/endpoint \
  -F "file=@/path/to/test-image.jpg"
```

Verify the response includes the correct file URL format.

## Questions or Issues?

If you encounter any issues:
1. Check Hostinger logs in control panel
2. Verify Node.js version compatibility
3. Contact Hostinger support for server configuration help
4. Check application logs: `npm start`

---

**Migration completed on**: January 21, 2026
**Previous storage**: AWS S3
**New storage**: Hostinger Local Disk
