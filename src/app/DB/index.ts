import config from "../config";
import { AboutModel } from "../modules/Settings/About/About.model";
import { PrivacyModel } from "../modules/Settings/privacy/Privacy.model";
import { TermsModel } from "../modules/Settings/Terms/Terms.model";
import { UserModel } from "../modules/User/user.model";
import { ProviderModel } from "../modules/Providers/provider.model";
export { seedMarketplace } from "./seedMarketplace";

const dummyPrivacy = {
  description: "Default Privacy Policy. Update via Admin Settings.",
};
const dummyAbout = {
  description: "Default About Us. Update via Admin Settings.",
};
const dummyTerms = {
  description: "Default Terms and Conditions. Update via Admin Settings.",
};

const fallbackAdmin = {
  email: "admin@gmail.com",
  password: "123456",
  name: "NearServe Admin",
  role: "admin" as const,
  isVerified: true,
  isApproved: true,
};

const demoCustomer = {
  email: "customer@nearserve.com",
  password: "123456",
  name: "Maya Chen",
  phone: "+8801711000001",
  role: "customer" as const,
  isVerified: true,
  isApproved: true,
  location: {
    type: "Point" as const,
    coordinates: [90.4125, 23.8103],
  },
};

const demoProvider = {
  email: "provider@nearserve.com",
  password: "123456",
  name: "Alex Rivera",
  phone: "+8801711000002",
  role: "provider" as const,
  isVerified: true,
  isApproved: true,
  location: {
    type: "Point" as const,
    coordinates: [90.4043, 23.7937],
  },
};

async function ensureUser(
  payload: Record<string, unknown> & { email: string; role: string },
) {
  const existing = await UserModel.findOne({ email: payload.email });
  if (existing) {
    const updates: Record<string, unknown> = {};
    if (!existing.isVerified) updates.isVerified = true;
    if (
      (payload.role === "provider" ||
        payload.role === "admin" ||
        payload.role === "super_admin") &&
      !existing.isApproved
    ) {
      updates.isApproved = true;
    }
    if (Object.keys(updates).length) {
      await UserModel.findByIdAndUpdate(existing._id, { $set: updates });
    }
    return existing;
  }
  return UserModel.create(payload);
}

export const seedAdmin = async () => {
  try {
    const email = (config.ADMIN_EMAIL as string) || fallbackAdmin.email;
    const password = (config.ADMIN_PASS as string) || fallbackAdmin.password;
    if (!email || !password) return;

    await ensureUser({
      email,
      password,
      name: "NearServe Admin",
      role: "admin",
      isVerified: true,
      isApproved: true,
    });
    // eslint-disable-next-line no-console
    console.log("Admin ready:", email);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error seeding Admin:", error);
  }
};

export const seedSuperAdmin = async () => {
  try {
    const email = config.SUPER_ADMIN_EMAIL as string;
    const password = config.SUPER_ADMIN_PASS as string;

    if (email && password) {
      await ensureUser({
        email,
        password,
        name: "NearServe Super Admin",
        role: "super_admin",
        isVerified: true,
        isApproved: true,
      });
      // eslint-disable-next-line no-console
      console.log("Super admin ready:", email);
    }

    // Keep demo marketplace accounts for Preview switcher
    await ensureUser(demoCustomer);
    // eslint-disable-next-line no-console
    console.log("Demo customer ready:", demoCustomer.email);

    const providerUser = await ensureUser(demoProvider);
    const providerProfile = await ProviderModel.findOne({
      userId: providerUser._id,
    });
    if (!providerProfile) {
      await ProviderModel.create({
        userId: providerUser._id,
        categories: ["plumbing", "electrical", "cleaning"],
        bio: "Verified neighborhood pro — fast response, fair pricing.",
        description: "Licensed local provider ready for same-day jobs.",
        trustScore: 92,
        completionRate: 97,
        avgResponseTime: 12,
        totalJobs: 48,
        stripeAccountStatus: "active",
        localPayout: {
          acceptsCod: true,
          acceptsBkash: true,
          acceptsNagad: true,
          bkashNumber: "01711000002",
          nagadNumber: "01711000002",
        },
      });
      // eslint-disable-next-line no-console
      console.log("Demo provider profile created.");
    } else {
      await ProviderModel.findByIdAndUpdate(providerProfile._id, {
        $set: {
          categories: ["plumbing", "electrical", "cleaning"],
          trustScore: providerProfile.trustScore || 92,
          stripeAccountStatus:
            providerProfile.stripeAccountStatus || "active",
        },
      });
      // eslint-disable-next-line no-console
      console.log("Demo provider profile ready.");
    }

    // eslint-disable-next-line no-console
    console.log("Demo provider ready:", demoProvider.email);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error seeding users:", error);
  }
};

export const seedPrivacy = async () => {
  try {
    const privacy = await PrivacyModel.findOne();
    if (!privacy) {
      await PrivacyModel.create(dummyPrivacy);
      // eslint-disable-next-line no-console
      console.log("Privacy policy seeded successfully.");
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error seeding privacy policy:", error);
  }
};

export const seedTerms = async () => {
  try {
    const terms = await TermsModel.findOne();
    if (!terms) {
      await TermsModel.create(dummyTerms);
      // eslint-disable-next-line no-console
      console.log("Terms and conditions seeded successfully.");
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error seeding terms and conditions:", error);
  }
};

export const seedAbout = async () => {
  try {
    const about = await AboutModel.findOne();
    if (!about) {
      await AboutModel.create(dummyAbout);
      // eslint-disable-next-line no-console
      console.log("About us seeded successfully.");
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error seeding about us:", error);
  }
};

export default seedSuperAdmin;
