const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const { GetCommand, PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { docClient, s3Client, jsonResponse, getUserFromEvent } = require('../lib/aws');

const COURSES_TABLE = process.env.COURSES_TABLE;
const PROGRESS_TABLE = process.env.PROGRESS_TABLE;
const CERTIFICATES_TABLE = process.env.CERTIFICATES_TABLE;
const MEDIA_BUCKET = process.env.MEDIA_BUCKET;

function buildCertificatePdf({ learnerName, courseTitle, instructor, issuedDate, certificateId }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Warm cream background
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#FAF8F5');

    // Outer & inner botanical borders
    doc.lineWidth(3).strokeColor('#2D6A4F').rect(28, 28, doc.page.width - 56, doc.page.height - 56).stroke();
    doc.lineWidth(1).strokeColor('#C26D3A').rect(38, 38, doc.page.width - 76, doc.page.height - 76).stroke();

    doc.fillColor('#2D6A4F').fontSize(14).text('LUMINA LEARN  •  CERTIFICATE OF COMPLETION', 0, 85, {
      align: 'center',
      characterSpacing: 2,
    });

    doc.fillColor('#6B7280').fontSize(13).text('This certifies with pride that', 0, 145, {
      align: 'center',
    });

    doc.fillColor('#1F2937').fontSize(36).text(learnerName, 0, 178, {
      align: 'center',
    });

    doc.fillColor('#6B7280').fontSize(13).text('has thoughtfully completed all lessons and assessments for', 0, 240, {
      align: 'center',
    });

    doc.fillColor('#C26D3A').fontSize(24).text(courseTitle, 60, 275, {
      align: 'center',
      width: doc.page.width - 120,
    });

    doc
      .strokeColor('#E5E7EB')
      .lineWidth(1)
      .moveTo(180, 355)
      .lineTo(doc.page.width - 180, 355)
      .stroke();

    doc.fillColor('#374151').fontSize(12).text(`Instructor: ${instructor}`, 120, 390);
    doc.text(`Issued on: ${issuedDate}`, 120, 412);
    doc.fillColor('#6B7280').fontSize(10).text(`Verification ID: ${certificateId}`, 0, 485, {
      align: 'center',
    });

    doc.end();
  });
}

exports.generateCertificate = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod;
  const user = getUserFromEvent(event);

  try {
    if (method === 'GET') {
      const { Items } = await docClient.send(
        new QueryCommand({
          TableName: CERTIFICATES_TABLE,
          IndexName: 'UserIndex',
          KeyConditionExpression: 'userId = :uid',
          ExpressionAttributeValues: { ':uid': user.userId },
        })
      );

      const enriched = await Promise.all(
        (Items || []).map(async (cert) => {
          const downloadUrl = await getSignedUrl(
            s3Client,
            new GetObjectCommand({ Bucket: MEDIA_BUCKET, Key: cert.s3Key }),
            { expiresIn: 900 }
          );
          return { ...cert, downloadUrl };
        })
      );

      return jsonResponse(200, { certificates: enriched });
    }

    const courseId = event.pathParameters?.courseId;
    if (!courseId) {
      return jsonResponse(400, { message: 'courseId is required.' });
    }

    const [{ Item: course }, { Item: progress }] = await Promise.all([
      docClient.send(new GetCommand({ TableName: COURSES_TABLE, Key: { courseId } })),
      docClient.send(
        new GetCommand({
          TableName: PROGRESS_TABLE,
          Key: { userId: user.userId, courseId },
        })
      ),
    ]);

    if (!course) {
      return jsonResponse(404, { message: 'Course not found.' });
    }

    if (!progress || progress.percentComplete < 100) {
      return jsonResponse(400, {
        message: 'Complete all lessons and pass the course quiz to unlock your certificate.',
        percentComplete: progress?.percentComplete || 0,
      });
    }

    const certificateId = `LUM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const issuedDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const pdfBuffer = await buildCertificatePdf({
      learnerName: user.name,
      courseTitle: course.title,
      instructor: course.instructor,
      issuedDate,
      certificateId,
    });

    const s3Key = `certificates/${user.userId}/${certificateId}.pdf`;
    await s3Client.send(
      new PutObjectCommand({
        Bucket: MEDIA_BUCKET,
        Key: s3Key,
        Body: pdfBuffer,
        ContentType: 'application/pdf',
        ServerSideEncryption: 'AES256',
      })
    );

    const record = {
      certificateId,
      userId: user.userId,
      learnerName: user.name,
      courseId,
      courseTitle: course.title,
      instructor: course.instructor,
      issuedDate,
      s3Key,
      createdAt: new Date().toISOString(),
    };

    await docClient.send(
      new PutCommand({
        TableName: CERTIFICATES_TABLE,
        Item: record,
      })
    );

    const downloadUrl = await getSignedUrl(
      s3Client,
      new GetObjectCommand({ Bucket: MEDIA_BUCKET, Key: s3Key }),
      { expiresIn: 900 }
    );

    return jsonResponse(200, {
      certificate: { ...record, downloadUrl },
      message: 'Congratulations! Your certificate is ready to download.',
    });
  } catch (err) {
    console.error('certificates.generateCertificate error:', err);
    return jsonResponse(500, { message: 'Could not generate your certificate right now.' });
  }
};
