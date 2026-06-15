const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const doc = new PDFDocument({ margin: 50, size: 'A4' });
const outputPath = path.join(__dirname, 'summary.pdf');
const stream = fs.createWriteStream(outputPath);

doc.pipe(stream);

// Metadata & Styling Colors
const primaryColor = '#1e293b';   // Dark Slate
const secondaryColor = '#0284c7'; // Sky Blue
const textColor = '#334155';      // Muted Slate Text
const listDotColor = '#0ea5e9';   // Sky Blue for dots

// Title
doc.fontSize(22).fillColor(primaryColor).font('Helvetica-Bold').text('Project Summary', { align: 'center' });
doc.fontSize(14).fillColor(secondaryColor).font('Helvetica-Bold').text('Robot Management Portal Backend (PostgreSQL & OTP Migration)', { align: 'center' });
doc.moveDown(1.5);

// Description Paragraph
doc.fontSize(10.5).fillColor(textColor).font('Helvetica').text(
  'This document provides a detailed summary of the architectural changes, API features, and testing implementations completed for the Robot Management Portal backend after removing MongoDB and integrating email OTP flows.',
  { align: 'justify' }
);
doc.moveDown(1.5);

const addSection = (title, points) => {
  // Section Title
  doc.fontSize(14).fillColor(secondaryColor).font('Helvetica-Bold').text(title);
  doc.moveDown(0.5);

  // Section Points
  doc.fontSize(10).fillColor(textColor).font('Helvetica');
  points.forEach(point => {
    if (point.startsWith('- ') || point.startsWith('* ')) {
      // Bullet point
      const text = point.substring(2);
      doc.fillColor(listDotColor).text(' •  ', { continued: true }).fillColor(textColor).text(text);
    } else {
      // Normal paragraph
      doc.text(point);
    }
    doc.moveDown(0.4);
  });
  doc.moveDown(1);
};

// Section 1
addSection('1. Relational Database Migration (PostgreSQL Only)', [
  'To simplify the architecture and improve deployment stability, we transitioned from a hybrid (PostgreSQL + MongoDB) database setup to a PostgreSQL-only architecture.',
  '- MongoDB / Mongoose Removal: Removed the mongoose package and deleted the MongoDB connection files, models (FaceVault, KnowledgeBase, Integration, AILog), and its associated tests.',
  '- PostgreSQL Schema Consolidation: All data models have been unified into PostgreSQL tables. This includes user biometric face registries (FaceVault), PDF/video manual metadata (KnowledgeBase), LLM prompt audits (AILogs), and third-party connector configurations (Integration).'
]);

// Section 2
addSection('2. Secure Email OTP Authentication Flow', [
  'We replaced direct authentication token generation on registration/login with a multi-step Email One-Time Password (OTP) verification system:',
  '- Resend.com Integration: Developed a service utilizing the Resend API to generate and dispatch secure HTML email messages containing a 6-digit access OTP.',
  '- Offline Mock Fallback: Added a robust fallback mechanism that outputs the OTP directly to console logs during local testing if no Resend API key is configured.',
  '- Access Hardening: Implemented OTP token validation with expiration checks on the verification endpoint before generating JWT auth tokens.'
]);

// Section 3
addSection('3. User Login Auditing with Supabase', [
  'To track login activity, we integrated a background auditing service:',
  '- Supabase Client Logger: Successful logins trigger an asynchronous log call to a Supabase database, recording the user\'s ID, email, client IP address, and User-Agent browser metadata.',
  '- Error Resilience: Designed the auditing service to log errors silently and retry once upon failure without interrupting or blocking the user\'s login experience.'
]);

// Section 4
addSection('4. Render Deployment & Optional MQTT Bridge', [
  'To guarantee seamless deployment on Render:',
  '- Optional MQTT connection: Configured Joi schema validations and connection guards in setupMqtt() so that if MQTT_BROKER_URL is omitted, the broker connection is skipped rather than crashing the process.',
  '- Root & Health Endpoint Check: Added GET route handlers for / and /health to return a 200 OK response. This prevents Render\'s deployment checks from receiving a catch-all 404 Not Found error.'
]);

// Section 5
addSection('5. Testing & Quality Assurance', [
  'The test suite has been updated to align with the database migration:',
  '- Jest Test Suites: All MongoDB-specific tests were removed. The PostgreSQL API routes, socket handler packet deduplications, Resend service behavior, and Supabase integration tests were validated.',
  '- Result: 43 tests across 6 test suites passed successfully with 0 errors.'
]);

// Section 6
addSection('6. Project Documentation & Repository Delivery', [
  '- Walkthroughs: Detailed implementation reports and walkthrough guides have been compiled.',
  '- GitHub Sync: Committed the clean code and pushed the branch agent/feat-auth-otp-supabase to the remote repository.'
]);

// Footer
doc.moveDown(1);
doc.fontSize(8.5).fillColor('#94a3b8').text('Generated by Antigravity AI Coding Assistant', { align: 'center' });

doc.end();

stream.on('finish', () => {
  console.log(`PDF generated successfully at: ${outputPath}`);
});
