const dotenv = require('dotenv');
dotenv.config();

const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { logActivity } = require('../utils/activityLogger');

const seedAdmin = async () => {
  const name = process.env.ADMIN_NAME || 'System Administrator';
  const email = (process.env.ADMIN_EMAIL || 'admin@pulseworks.ai').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'Admin@PulseWorks2026';

  try {
    await connectDB();
    let admin = await User.findOne({ email });

    if (admin) {
      if (admin.role !== 'admin') {
        admin.role = 'admin';
        await admin.save();
        console.log(`Updated existing user "${email}" to admin role.`);
      } else {
        console.log(`Admin user "${email}" already exists.`);
      }
      return;
    }

    admin = new User({
      name,
      email,
      password,
      role: 'admin',
      isActive: true,
    });
    await admin.save();

    const workspace = await Workspace.create({
      name: 'PulseWorks Admin Workspace',
      description: 'Default workspace for system administration',
      owner: admin._id,
      members: [{ user: admin._id, role: 'owner' }],
    });

    admin.workspaces = [workspace._id];
    admin.activeWorkspace = workspace._id;
    await admin.save();

    await logActivity({
      userId: admin._id,
      workspaceId: workspace._id,
      action: 'workspace_created',
      description: `Admin workspace "${workspace.name}" provisioned`,
    });

    console.log(`Seeded admin account successfully: ${email}`);
  } catch (err) {
    console.error('Admin seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

seedAdmin();

