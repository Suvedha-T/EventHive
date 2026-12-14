require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Department = require('../models/Department');
const User = require('../models/User');
const Event = require('../models/Event');
const ExternalEvent = require('../models/ExternalEvent');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');

const DEPARTMENTS_DATA = [
  {
    name: 'Computer Science & Engineering',
    code: 'CSE',
    description: 'Department of Computer Science, Software Engineering, and Systems.',
  },
  {
    name: 'Artificial Intelligence & Machine Learning',
    code: 'AIML',
    description: 'Department of AI, Deep Learning, Data Science, and Intelligent Systems.',
  },
  {
    name: 'Electronics & Communication Engineering',
    code: 'ECE',
    description: 'Department of Embedded Systems, VLSI, IoT, and Communications.',
  },
  {
    name: 'Electrical & Electronics Engineering',
    code: 'EEE',
    description: 'Department of Power Systems, Control Engineering, and Smart Grids.',
  },
  {
    name: 'Mechanical Engineering',
    code: 'MECH',
    description: 'Department of Robotics, CAD/CAM, Thermal, and Manufacturing.',
  },
  {
    name: 'Civil Engineering',
    code: 'CIVIL',
    description: 'Department of Structural Engineering, Smart Infrastructure, and Sustainability.',
  },
];

const addDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(9, 30, 0, 0);
  return d;
};

const runSeed = async () => {
  try {
    await connectDB();
    console.log('Connected to MongoDB for seeding...');

    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@eventhive.edu').toLowerCase().trim();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMeAdmin123!';
    const adminName = process.env.SEED_ADMIN_NAME || 'System Administrator';

    if (!process.env.SEED_ADMIN_PASSWORD) {
      console.warn(
        'Warning: SEED_ADMIN_PASSWORD is not set in .env. Using fallback development password. Change it in production!'
      );
    }

    // 1. Ensure Departments
    const deptMap = {};
    for (const dept of DEPARTMENTS_DATA) {
      let existing = await Department.findOne({ code: dept.code });
      if (!existing) {
        existing = await Department.create(dept);
        console.log(`Created department: ${dept.code}`);
      }
      deptMap[dept.code] = existing;
    }

    // 2. Ensure Initial Admin
    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      admin = await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        isActive: true,
      });
      console.log(`Created admin account: ${adminEmail}`);
    } else {
      console.log(`Admin account already exists: ${adminEmail}`);
    }

    const includeDemo = process.env.SEED_INCLUDE_DEMO_DATA !== 'false';
    if (!includeDemo) {
      console.log('SEED_INCLUDE_DEMO_DATA=false; skipping demo data.');
      await mongoose.disconnect();
      return;
    }

    // 3. Demo Organizers
    const organizerConfigs = [
      {
        name: 'Dr. Kavya Nair',
        email: 'cse.organizer@eventhive.edu',
        deptCode: 'CSE',
        phone: '+91 98765 11001',
      },
      {
        name: 'Prof. Arjun Mehta',
        email: 'aiml.organizer@eventhive.edu',
        deptCode: 'AIML',
        phone: '+91 98765 11002',
      },
      {
        name: 'Dr. Priya Iyer',
        email: 'ece.organizer@eventhive.edu',
        deptCode: 'ECE',
        phone: '+91 98765 11003',
      },
    ];

    const organizers = {};
    for (const cfg of organizerConfigs) {
      let org = await User.findOne({ email: cfg.email });
      if (!org) {
        org = await User.create({
          name: cfg.name,
          email: cfg.email,
          password: process.env.SEED_DEMO_PASSWORD || 'EventHive@123',
          role: 'organizer',
          department: deptMap[cfg.deptCode]._id,
          phone: cfg.phone,
          isActive: true,
        });
        await Department.updateOne(
          { _id: deptMap[cfg.deptCode]._id },
          { $addToSet: { assignedOrganizers: org._id } }
        );
        console.log(`Created organizer: ${cfg.email}`);
      }
      organizers[cfg.deptCode] = org;
    }

    // 4. Demo Students
    const studentConfigs = [
      {
        name: 'Rohan Sharma',
        email: 'rohan.cse@eventhive.edu',
        registrationNumber: 'EH2024CSE001',
        deptCode: 'CSE',
        year: 2,
      },
      {
        name: 'Ananya Verma',
        email: 'ananya.aiml@eventhive.edu',
        registrationNumber: 'EH2024AIML014',
        deptCode: 'AIML',
        year: 3,
      },
    ];

    const students = [];
    for (const st of studentConfigs) {
      let student = await User.findOne({ email: st.email });
      if (!student) {
        student = await User.create({
          name: st.name,
          email: st.email,
          password: process.env.SEED_DEMO_PASSWORD || 'EventHive@123',
          role: 'student',
          registrationNumber: st.registrationNumber,
          department: deptMap[st.deptCode]._id,
          year: st.year,
          isActive: true,
        });
        console.log(`Created student: ${st.email}`);
      }
      students.push(student);
    }

    // 5. Demo Events (only if collection is empty)
    const eventCount = await Event.countDocuments();
    if (eventCount === 0) {
      const demoEvents = [
        {
          title: 'Campus HackSprint 2026',
          description:
            'A 24-hour inter-department hackathon focused on building practical AI, FinTech, and Smart Campus solutions. Teams of 2 to 4 collaborate with industry mentors and present live prototypes.',
          department: deptMap.CSE._id,
          category: 'Hackathon',
          eventScope: 'Inter-department',
          eventDate: addDays(10),
          startTime: '09:00 AM',
          endTime: '05:00 PM',
          registrationDeadline: addDays(7),
          venue: 'Main Innovation Auditorium',
          eligibilityCriteria: 'Open to all undergraduate engineering students across departments.',
          eligibleDepartments: [],
          eligibleYears: [1, 2, 3, 4],
          maxCapacity: 120,
          registrationFee: 0,
          posterUrl:
            'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'team',
          minTeamSize: 2,
          maxTeamSize: 4,
          registrationInstructions: 'Bring your college ID card and laptop with charger.',
          status: 'Approved',
          organizer: organizers.CSE._id,
          approvedBy: admin._id,
          approvedAt: new Date(),
        },
        {
          title: 'Computer Vision & Neural Networks Hands-On Workshop',
          description:
            'An intensive practical workshop covering convolutional architectures, object detection pipelines, and deploying vision models on edge devices.',
          department: deptMap.AIML._id,
          category: 'Workshop',
          eventScope: 'Inter-department',
          eventDate: addDays(5),
          startTime: '10:00 AM',
          endTime: '04:00 PM',
          registrationDeadline: addDays(4),
          venue: 'AI Research Lab - Block C',
          eligibilityCriteria: 'Basic Python familiarity recommended. Open to 2nd, 3rd, and 4th year students.',
          eligibleDepartments: [],
          eligibleYears: [2, 3, 4],
          maxCapacity: 60,
          registrationFee: 0,
          posterUrl:
            'https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'individual',
          minTeamSize: 1,
          maxTeamSize: 1,
          registrationInstructions: 'Pre-install Python 3.10+ or use Google Colab.',
          status: 'Approved',
          organizer: organizers.AIML._id,
          approvedBy: admin._id,
          approvedAt: new Date(),
        },
        {
          title: 'CSE CodeClash Competitive Coding Contest',
          description:
            'Solve algorithmic challenges under timed rounds testing dynamic programming, graphs, and data structures. Great preparation for technical interviews.',
          department: deptMap.CSE._id,
          category: 'Technical',
          eventScope: 'Inter-department',
          eventDate: addDays(6),
          startTime: '02:00 PM',
          endTime: '05:30 PM',
          registrationDeadline: addDays(5),
          venue: 'Programming Lab 1 & 2',
          eligibilityCriteria: 'Open to 1st, 2nd, and 3rd year students.',
          eligibleDepartments: [],
          eligibleYears: [1, 2, 3],
          maxCapacity: 80,
          registrationFee: 0,
          posterUrl:
            'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'individual',
          minTeamSize: 1,
          maxTeamSize: 1,
          registrationInstructions: 'Report 15 minutes early for lab seat allocation.',
          status: 'Approved',
          organizer: organizers.CSE._id,
          approvedBy: admin._id,
          approvedAt: new Date(),
        },
        {
          title: 'Embedded IoT & Robotics Symposium',
          description:
            'Annual ECE technical symposium featuring keynote sessions on RISC-V microcontrollers, autonomous sensor fusion, and live hardware demos.',
          department: deptMap.ECE._id,
          category: 'Symposium',
          eventScope: 'Inter-department',
          eventDate: addDays(14),
          startTime: '09:30 AM',
          endTime: '04:30 PM',
          registrationDeadline: addDays(11),
          venue: 'ECE Seminar Hall',
          eligibilityCriteria: 'Open to all departments.',
          eligibleDepartments: [],
          eligibleYears: [],
          maxCapacity: 150,
          registrationFee: 150,
          posterUrl:
            'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'both',
          minTeamSize: 1,
          maxTeamSize: 3,
          registrationInstructions: 'Fee includes workshop kit and participation certificate.',
          status: 'Approved',
          organizer: organizers.ECE._id,
          approvedBy: admin._id,
          approvedAt: new Date(),
        },
        {
          title: 'AIML Intra-Department Paper Presentation',
          description:
            'Present original survey or research papers on generative AI, responsible machine learning, and multimodal systems to faculty reviewers.',
          department: deptMap.AIML._id,
          category: 'Paper Presentation',
          eventScope: 'Intra-department',
          eventDate: addDays(12),
          startTime: '11:00 AM',
          endTime: '03:00 PM',
          registrationDeadline: addDays(9),
          venue: 'AIML Conference Room 204',
          eligibilityCriteria: 'Exclusive to AIML department students.',
          eligibleDepartments: [deptMap.AIML._id],
          eligibleYears: [2, 3, 4],
          maxCapacity: 40,
          registrationFee: 0,
          posterUrl:
            'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'both',
          minTeamSize: 1,
          maxTeamSize: 2,
          registrationInstructions: 'Submit abstract PDF to the department coordinator before event day.',
          status: 'Approved',
          organizer: organizers.AIML._id,
          approvedBy: admin._id,
          approvedAt: new Date(),
        },
        {
          title: 'Inter-Department Cricket & Futsal Cup',
          description:
            'Annual college sports championship bringing together department squads for knockout futsal and 8-over cricket matches.',
          department: deptMap.MECH._id,
          category: 'Sports',
          eventScope: 'Sports',
          eventDate: addDays(18),
          startTime: '07:30 AM',
          endTime: '06:00 PM',
          registrationDeadline: addDays(15),
          venue: 'University Sports Complex',
          eligibilityCriteria: 'Valid college sports ID required.',
          eligibleDepartments: [],
          eligibleYears: [],
          maxCapacity: 100,
          registrationFee: 100,
          posterUrl:
            'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80',
          registrationType: 'team',
          minTeamSize: 5,
          maxTeamSize: 8,
          registrationInstructions: 'Wear proper athletic footwear.',
          status: 'Pending',
          organizer: organizers.ECE._id,
        },
      ];

      const createdEvents = await Event.insertMany(demoEvents);
      console.log(`Seeded ${createdEvents.length} demo events.`);

      // Sample registration for student 1
      await Registration.create({
        student: students[0]._id,
        event: createdEvents[2]._id,
        registrationType: 'individual',
        status: 'Registered',
      });
      await Event.updateOne({ _id: createdEvents[2]._id }, { $inc: { registeredCount: 1 } });

      await Notification.create({
        user: students[0]._id,
        message: `Welcome to EventHive! You are registered for "${createdEvents[2].title}".`,
        type: 'registration_success',
        relatedEvent: createdEvents[2]._id,
      });
    }

    // 6. Demo External Events
    const extCount = await ExternalEvent.countDocuments();
    if (extCount === 0) {
      await ExternalEvent.create([
        {
          organizationName: 'National Institute of Technology Tech Council',
          eventName: 'All-India Open Source Summit 2026',
          location: 'Bengaluru Convention Center / Hybrid',
          eventDate: addDays(25),
          description:
            'Two-day national summit featuring open-source maintainers, cloud-native workshops, and student lightning talks.',
          category: 'Seminar',
          externalRegistrationUrl: 'https://example.org/open-source-summit',
          registrationDeadline: addDays(20),
          registrationMode: 'interest_and_external',
          submittedBy: admin._id,
          approvalStatus: 'Approved',
        },
        {
          organizationName: 'IEEE Student Consortium',
          eventName: 'IEEE GreenTech Innovation Challenge',
          location: 'Chennai Tech Park',
          eventDate: addDays(30),
          description:
            'Inter-college sustainability engineering hackathon hosted by IEEE regional chapter.',
          category: 'Hackathon',
          externalRegistrationUrl: 'https://example.org/ieee-greentech',
          registrationDeadline: addDays(24),
          registrationMode: 'interest_and_external',
          submittedBy: organizers.ECE._id,
          approvalStatus: 'Pending',
        },
      ]);
      console.log('Seeded demo external events.');
    }

    console.log('Seed completed successfully.');
    await mongoose.disconnect();
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
};

runSeed();
