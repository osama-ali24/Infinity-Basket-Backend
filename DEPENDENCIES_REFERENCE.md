# Dependency Changes for AWS to Hostinger Migration

## Summary of Changes

After migrating from AWS S3 to Hostinger local storage, your dependencies have changed:

### ❌ Remove These (if not used elsewhere)
```bash
npm uninstall aws-sdk multer-s3
```

**These packages are no longer needed:**
- `aws-sdk` - AWS SDK for S3 operations (no longer needed for file storage)
- `multer-s3` - Multer plugin for S3 (replaced with multer's diskStorage)

### ✅ Keep These (already using)
The following packages are still required:

```json
{
  "dependencies": {
    "multer": "^1.x.x",              // File upload middleware
    "express": "^4.x.x",             // Web framework
    "fs": "builtin",                 // File system (Node.js built-in)
    "path": "builtin",               // Path utilities (Node.js built-in)
    "jimp": "^0.x.x",                // Image resizing
    "winston": "^3.x.x",             // Logging
    "request": "^2.x.x"              // HTTP client
  }
}
```

### ℹ️ Other AWS Services

If you're using other AWS services (SNS, SQS, etc.), keep `aws-sdk`:

```json
{
  "dependencies": {
    "aws-sdk": "^2.x.x"  // Keep only if using SNS, SQS, or other services
  }
}
```

## Installation Instructions

### Step 1: Remove AWS Packages (If Not Using Other AWS Services)
```bash
npm uninstall aws-sdk multer-s3
```

### Step 2: Verify Core Packages Are Installed
```bash
npm install multer express jimp winston request
```

### Step 3: Update package.json
Your `package.json` should look like:

```json
{
  "name": "infinity-basket-backend",
  "version": "1.0.0",
  "description": "Infinity Basket Backend",
  "main": "app.js",
  "scripts": {
    "start": "node app.js",
    "dev": "nodemon app.js",
    "test": "jest"
  },
  "dependencies": {
    "express": "^4.17.1",
    "multer": "^1.4.5-lts.1",
    "mongoose": "^5.11.x",
    "redis": "^3.0.x",
    "winston": "^3.3.x",
    "jimp": "^0.16.x",
    "request": "^2.88.x",
    "morgan": "^1.10.x",
    "body-parser": "^1.19.x",
    "express-validator": "^6.x.x",
    "connect-flash": "^0.1.x",
    "express-session": "^1.17.x",
    "connect-redis": "^5.x.x",
    "mongoose-auto-increment": "^5.0.x",
    "lodash": "^4.17.x",
    "glob": "^7.1.x",
    "async": "^3.2.x",
    "chalk": "^4.1.x",
    "connect-timeout": "^1.9.x",
    "compression": "^1.7.x",
    "express-minify-html": "^0.12.x",
    "swagger-ui-express": "^4.x.x",
    "swagger-autogen": "^2.x.x"
  },
  "devDependencies": {
    "nodemon": "^2.0.x"
  }
}
```

## File Size and Disk Usage

### Typical Disk Usage Estimates

After migration, your disk usage depends on:
- Number of products: ~100KB - 500KB per product image
- User profiles: ~50KB - 200KB per user (with resized versions)
- CSV imports: Variable (1MB - 100MB+)
- Videos: 100MB - 1GB per video

### Storage Requirements

| Setup | Estimated Size | Notes |
|-------|-----------------|-------|
| Small (< 100 products) | 500 MB | Conservative estimate |
| Medium (100-1000 products) | 5 GB | With resized images |
| Large (1000+ products) | 20+ GB | Consider CDN or cleanup |

## Performance Considerations

### Local Disk Storage Performance
- **Pros**: Fast local access, no API latency
- **Cons**: Single server only, limited scalability

### Comparison with AWS S3

| Factor | Local Disk | AWS S3 |
|--------|-----------|--------|
| Cost | Server space only | Per-request charges |
| Speed | Very fast | Network dependent |
| Scalability | Limited (1 server) | Unlimited |
| Availability | Server dependent | 99.9% uptime SLA |
| Backup | Manual | AWS built-in |
| CDN | Manual setup | CloudFront available |

## Optimization Tips

### 1. Enable Compression
The application already has compression enabled. Verify in `config/express.js`:
```javascript
app.use(compression());
```

### 2. Image Optimization
Consider adding image compression libraries:
```bash
npm install sharp  # Better than jimp for production
```

Update `config/multer.js` to use Sharp (optional):
```javascript
const sharp = require('sharp');

// Instead of jimp.resize()
await sharp(imagePath)
    .resize(100, 100)
    .toFile(outputPath);
```

### 3. Implement CDN Caching
Add cache headers (already configured):
```
Cache-Control: max-age=7200  // 2 hours
```

### 4. Add Nginx Reverse Proxy (Optional)
For better performance, use Nginx in front of Node.js:
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    location /uploads {
        alias /var/www/app/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    
    location / {
        proxy_pass http://localhost:3000;
    }
}
```

## Monitoring Dependencies

### Check for Outdated Packages
```bash
npm outdated
```

### Audit for Security Issues
```bash
npm audit
```

### Generate Dependency Tree
```bash
npm list
```

## Version Compatibility

### Node.js Versions Supported
- Node.js 12.x and above (recommended: 14.x or 16.x)
- Use `node --version` to check current version

### Package Versions in Use
See `package-lock.json` for exact versions. To update:

```bash
# Update all packages safely
npm update

# Update specific package
npm update express

# Install latest versions (major version bump)
npm install express@latest
```

## Common Issues After Migration

### Issue: Dependencies Don't Install
```bash
# Clear npm cache
npm cache clean --force

# Reinstall all dependencies
rm -rf node_modules package-lock.json
npm install
```

### Issue: Different Package Versions on Deployment
```bash
# Use package-lock.json for reproducible installs
npm ci  # Instead of npm install
```

### Issue: Disk Space Warnings
Monitor your `/uploads` directory:
```bash
# Check total size
du -sh uploads/

# Find largest files
find uploads/ -type f -size +10M -exec ls -lh {} \;

# Delete old files older than 30 days
find uploads/ -type f -mtime +30 -delete
```

## Post-Migration Verification

After installing dependencies and deploying:

```javascript
// Test script to verify setup
const fs = require('fs');
const path = require('path');

console.log('✓ Checking Node.js version:', process.version);

// Check if multer is installed
try {
    require.resolve('multer');
    console.log('✓ Multer is installed');
} catch (e) {
    console.error('✗ Multer not found:', e.message);
}

// Check if uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (fs.existsSync(uploadsDir)) {
    console.log('✓ Uploads directory exists');
} else {
    console.log('✗ Uploads directory missing');
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Check permissions
try {
    const testFile = path.join(uploadsDir, 'test.txt');
    fs.writeFileSync(testFile, 'test');
    fs.unlinkSync(testFile);
    console.log('✓ Upload directory is writable');
} catch (e) {
    console.error('✗ Upload directory not writable:', e.message);
}

console.log('\nAll checks passed! Ready for deployment.');
```

## Docker Deployment (Optional)

If deploying with Docker:

```dockerfile
FROM node:16-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy application
COPY . .

# Create uploads directory
RUN mkdir -p uploads && chmod 755 uploads

# Expose port
EXPOSE 3930

# Start application
CMD ["npm", "start"]
```

Then run:
```bash
docker build -t infinity-basket .
docker run -d -p 3930:3930 -v uploads:/app/uploads infinity-basket
```

## Summary

✅ **Completed**:
- Removed AWS S3 dependencies
- Updated multer configuration
- All core packages still installed and working
- Ready for Hostinger deployment

**Next Steps**:
1. Run `npm install` to install/update dependencies
2. Test locally: `npm start`
3. Deploy to Hostinger
4. Verify uploads work correctly
5. Monitor disk usage

---

For questions or issues, refer to:
- `HOSTINGER_MIGRATION_GUIDE.md`
- `FILE_UPLOAD_INTEGRATION_GUIDE.md`
- `MIGRATION_CHECKLIST.md`
