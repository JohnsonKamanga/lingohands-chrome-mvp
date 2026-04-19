#!/bin/bash

# LingoHands Chrome Extension Packaging Script
# Creates production-ready ZIP for Chrome Web Store

set -e

echo "🚀 Building LingoHands Chrome Extension for production..."

# Clean previous builds
echo "🧹 Cleaning previous builds..."
rm -rf dist/
rm -f lingohands.zip

# Build extension
echo "📦 Building extension..."
npm run build

# Check if build was successful
if [ ! -d "dist/" ]; then
    echo "❌ Build failed - dist directory not found"
    exit 1
fi

# Create production ZIP
echo "📦 Creating production ZIP..."
cd dist/
zip -r ../lingohands.zip .
cd ..

# Verify ZIP was created
if [ ! -f "lingohands.zip" ]; then
    echo "❌ ZIP creation failed"
    exit 1
fi

# Get file sizes
ZIP_SIZE=$(du -h lingohands.zip | cut -f1)
DIST_SIZE=$(du -sh dist/ | cut -f1)

echo "✅ Build complete!"
echo "📊 Package sizes:"
echo "   ZIP: $ZIP_SIZE"
echo "   Dist: $DIST_SIZE"
echo ""
echo "🎯 Ready for Chrome Web Store submission:"
echo "   lingohands.zip"

# Optional: Run security check
if command -v unzip &> /dev/null; then
    echo "🔒 Running security check..."
    unzip -t lingohands.zip || echo "⚠️  ZIP validation failed"
fi
