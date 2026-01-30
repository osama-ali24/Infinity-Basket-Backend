# AWS to Hostinger Migration - Implementation Checklist

## ✅ Completed Tasks

### Code Changes
- [x] Updated `config/multer.js` - Removed AWS SDK, implemented local disk storage
- [x] Updated `config/express.js` - Added `/uploads` static file serving
- [x] Updated `config/env/development.json` - Replaced AWS S3 config with local storage
- [x] Updated `config/env/production.json` - Replaced AWS S3 config with Hostinger settings
- [x] Updated `config/env/staging.json` - Updated AWS S3 config with local storage

### File Updates Specific to Multer
- [x] `upload()` function - Local disk storage
- [x] `uploadProductsInCatalouge()` - Local disk storage
- [x] `uploadCSV()` - Local disk storage
- [x] `uploadVideo()` - Local disk storage
- [x] `uploadResizedImage()` - Local disk storage with proper directory creation
- [x] `uploadCompresedImage()` - Local disk storage with proper directory creation
- [x] `uploadCSVFile()` - Local file writing

## 🔄 TODO: Before Deploying to Production

### 1. Test Locally
- [ ] Install Node dependencies: `npm install`
- [ ] Run application: `npm start`
- [ ] Test file upload endpoints
- [ ] Verify files are saved to `/uploads` directory
- [ ] Check file URLs are accessible at `http://localhost:PORT/uploads/...`

### 2. Database Migration
- [ ] Backup your MongoDB database
- [ ] Create migration script to update existing file URLs
- [ ] Replace `https://s3.amazonaws.com/...` with `https://yourdomain.com/uploads/...`
- [ ] Test data retrieval after migration

### 3. Hostinger Setup
- [ ] Update `config/env/production.json`:
  - Replace `"baseUrl"` with your actual domain
  - Example: `"https://myapp.com/uploads"`
- [ ] Create `/uploads` directory on Hostinger server
- [ ] Set correct permissions: `chmod 755 uploads/`
- [ ] Verify enough disk space available

### 4. Data Migration (If Upgrading Existing App)
- [ ] Download existing files from AWS S3 bucket
- [ ] Upload to Hostinger `/uploads` directory
- [ ] Update database URLs with new domain
- [ ] Verify all files are accessible

### 5. Environment Variables
- [ ] Remove AWS credentials from environment variables (if not used elsewhere)
- [ ] Ensure `NODE_ENV` is correctly set on Hostinger
- [ ] Test that config loads correctly

### 6. Testing on Hostinger
- [ ] Deploy to Hostinger staging
- [ ] Test file uploads work correctly
- [ ] Test file downloads/access
- [ ] Test image resizing functionality
- [ ] Monitor disk space
- [ ] Check error logs

### 7. Performance & Backup
- [ ] Set up automated backups for `/uploads` directory
- [ ] Configure disk space monitoring
- [ ] Set up log rotation
- [ ] Consider implementing file cleanup for old uploads

## 📁 Created/Modified Files Summary

| File | Change | Purpose |
|------|--------|---------|
| `config/multer.js` | Modified | Replaced AWS S3 with local disk storage |
| `config/express.js` | Modified | Added `/uploads` static file serving |
| `config/env/development.json` | Modified | Updated storage config |
| `config/env/production.json` | Modified | Updated storage config |
| `config/env/staging.json` | Modified | Updated storage config |
| `HOSTINGER_MIGRATION_GUIDE.md` | **Created** | Complete migration documentation |

## 🚀 Deployment Checklist

Before going live:

```bash
# 1. Install dependencies
npm install

# 2. Test locally
npm start

# 3. Build/prepare for production
npm run build  # if applicable

# 4. On Hostinger server:
# Create uploads directory
mkdir -p uploads
chmod 755 uploads

# 5. Set environment
export NODE_ENV=production

# 6. Start application
npm start
# or use PM2: pm2 start app.js --name infinity
```

## ⚠️ Important Reminders

1. **No More AWS Credentials Needed**: Remove AWS credentials from environment if not using other AWS services
2. **Backup First**: If migrating existing data, backup everything
3. **File URLs Change**: Update any hardcoded S3 URLs in your code
4. **Disk Space**: Monitor `/uploads` directory size
5. **Permissions**: Ensure web server user can write to uploads directory
6. **Scaling**: This solution works for single server; consider alternatives if you need multi-server setup

## 📞 Support Resources

- Hostinger Documentation: Check your hosting control panel
- Node.js Documentation: https://nodejs.org/en/docs/
- Express.js Documentation: https://expressjs.com/
- Multer Documentation: https://github.com/expressjs/multer

## 🔗 Related Files to Check

If you have other files that reference S3 uploads, check:
- API route handlers that construct URLs
- Frontend code that displays file URLs
- Email templates with file links
- Admin panels showing uploaded files
- Any cron jobs that handle file management

Search for `s3.amazonaws.com` or `config.aws.s3` to find all S3 references.

---

**Status**: Migration Code Complete ✅
**Next Step**: Test locally and deploy to Hostinger staging
**Estimated Completion**: Same day after testing
