require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const doctorsData = [
  {
    name: 'Dr. Aarti Patel',
    specialization: 'Cardiology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Dermatology',
    consultationFee: 400,
    isAvailable: true,
  },
  {
    name: 'Dr. Sneha Shah',
    specialization: 'Orthopedics',
    consultationFee: 600,
    isAvailable: false,
  },
  {
    name: 'Dr. Vikram Desai',
    specialization: 'General Medicine',
    consultationFee: 300,
    isAvailable: true,
  },
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Seed doctors if collection is empty
    const existingDoctors = await Doctor.countDocuments();
    if (existingDoctors === 0) {
      await Doctor.insertMany(doctorsData);
      console.log(`Seeded ${doctorsData.length} doctors (including 1 unavailable doctor).`);
    } else {
      console.log(`Doctors collection already has ${existingDoctors} records. Skipping doctor seed.`);
    }

    // Seed a sample doctor user account for testing DoctorPanel & doctor endpoints
    const doctorEmail = 'doctor@medislot.com';
    const existingDoctorUser = await User.findOne({ email: doctorEmail });
    if (!existingDoctorUser) {
      const hashedPassword = await bcrypt.hash('Doctor@123', 10);
      await User.create({
        name: 'Dr. Aarti Patel',
        email: doctorEmail,
        password: hashedPassword,
        phone: '9876543210',
        role: 'doctor',
      });
      console.log('Seeded doctor user: doctor@medislot.com / Doctor@123');
    } else {
      console.log('Sample doctor user already exists.');
    }

    // Seed a sample patient user account for quick testing
    const patientEmail = 'patient@medislot.com';
    const existingPatientUser = await User.findOne({ email: patientEmail });
    if (!existingPatientUser) {
      const hashedPassword = await bcrypt.hash('Patient@123', 10);
      await User.create({
        name: 'Rahul Sharma',
        email: patientEmail,
        password: hashedPassword,
        phone: '9123456780',
        role: 'patient',
      });
      console.log('Seeded patient user: patient@medislot.com / Patient@123');
    } else {
      console.log('Sample patient user already exists.');
    }

    console.log('Seeding complete.');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  }
}

seed();
