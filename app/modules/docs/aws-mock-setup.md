# AWS Mock Configuration – Development Environment

## Project Information

- **Project:** Infinity Basket – Backend  
- **Branch:** feature  
- **Author:** Wazir Aman  
- **Date:** 6 January 2026  

---

## Overview

This document describes the changes made to the development environment configuration to resolve issues caused by unavailable AWS services.

The original setup attempted to upload images directly to AWS S3, which is not accessible in the current development environment. This resulted in runtime errors during application execution.

---

## Original Configuration (Before Change)

The application was previously configured to use AWS S3 for image uploads, as shown below:

```json
"aws": {
  "s3": {
    "accessKeyId": "<REDACTED>",
    "secretAccessKey": "<REDACTED>",
    "region": "me-south-1",
    "bucket": "infinitystaging",

    "merchantTypeSmallResizeDirectory": "merchantTypeImages/100X100/",
    "merchantTypeMediumResizeDirectory": "merchantTypeImages/300X300/",
    "merchantTypeLargeResizeDirectory": "merchantTypeImages/1000X1000/",

    "merchantSmallResizeDirectory": "merchantImages/100X100/",
    "merchantMediumResizeDirectory": "merchantImages/300X300/",
    "merchantLargeResizeDirectory": "merchantImages/1000X1000/",

    "productSmallResizeDirectory": "productImages/100X100/",
    "productMediumResizeDirectory": "productImages/300X300/",
    "productLargeResizeDirectory": "productImages/1000X1000/",

    "profileImageSmallResizeDirectory": "profileImages/100X100/",
    "profileImageMediumResizeDirectory": "profileImages/300X300/",
    "profileImageLargeResizeDirectory": "profileImages/1000X1000/",

    "verificationDocumentsSmallResizeDirectory": "verificationDocuments/100X100/",
    "verificationDocumentsMediumResizeDirectory": "verificationDocuments/300X300/",
    "verificationDocumentsLargeResizeDirectory": "verificationDocuments/1000X1000/",

    "generalSmallResizeDirectory": "general/100X100/",
    "generalMediumResizeDirectory": "general/300X300/",
    "generalLargeResizeDirectory": "general/1000X1000/",

    "receiptSmallResizeDirectory": "receipt/100X100/",
    "receiptMediumResizeDirectory": "receipt/300X300/",
    "receiptLargeResizeDirectory": "receipt/1000X1000/",

    "CSVFiles": "CSVFiles",
    "promoImageDirectory": "promoImages/1000X1000/",
    "promoImageResizeDirectory": "promoImages/100X100/",
    "promoImageMediumResizeDirectory": "promoImages/300X300/",
    "promoMobileImageDirectory": "promoImages/370X140/",
    "productCatalougeDirectory": "productCatalouge/",
    "bannerDirectory": "bannerDirectory/"
  }
}

---

// ## Problem Identified 

The configuration attempted to upload images to AWS S3.
AWS services were not available in the development environment.
This caused runtime errors and prevented the application from running correctly.

---

// ## Solution Implemented

A mock AWS server was created using Docker.
The development.json configuration was updated to point to the mock AWS service instead of real AWS resources.
Sensitive credentials were removed and replaced with mock or environment-based values.

---

// ##Outcome

The application now runs successfully in the local development environment.
Image upload functionality works against the mock AWS service.
No dependency on real AWS infrastructure during development.