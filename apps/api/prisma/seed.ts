import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { computeMatchState } from '../src/modules/scoring/scoring.engine.js';

const prisma = new PrismaClient();

async function main() {
  if (process.env.ALLOW_DEMO_SEED !== 'true' || process.env.NODE_ENV === 'production') {
    throw new Error(
      'Refusing to run demo seed: set ALLOW_DEMO_SEED=true and NODE_ENV!=production in local/staging only.'
    );
  }
  console.log('🌱 Starting Sports Ghuru database seeding (local/staging demo)...');

  // Clean existing records
  await prisma.trialAudit.deleteMany();
  await prisma.trialRequest.deleteMany();
  await prisma.tournamentRegistration.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.camp.deleteMany();
  await prisma.sportsFacility.deleteMany();
  await prisma.coachProfile.deleteMany();
  await prisma.academyCoach.deleteMany();
  await prisma.academyLocation.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.academySubscription.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.academy.deleteMany();
  await prisma.user.deleteMany();

  const seedDemoPassword = process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(16).toString('base64url');
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD || crypto.randomBytes(16).toString('base64url');
  const passwordHash = await bcrypt.hash(seedDemoPassword, 12);
  const adminPasswordHash = await bcrypt.hash(seedAdminPassword, 12);

  // 1. Create Core Users
  console.log('👤 Creating demo users...');
  const superAdmin = await prisma.user.create({
    data: {
      email: 'admin@sportsghuru.in',
      fullName: 'Vikram Sridhar (Super Admin)',
      phone: '9840112233',
      passwordHash: adminPasswordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
  });

  const superAdminCom = await prisma.user.create({
    data: {
      email: 'admin@sportsghuru.com',
      fullName: 'Sports Ghuru Master Admin',
      phone: '9840119999',
      passwordHash: adminPasswordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
  });

  const sportsAdmin = await prisma.user.create({
    data: {
      email: 'moderator@sportsghuru.in',
      fullName: 'Kavitha Raman (Sports Moderator)',
      phone: '9840112234',
      passwordHash,
      role: 'SPORTS_ADMIN',
      status: 'ACTIVE',
    },
  });

  const owner1 = await prisma.user.create({
    data: {
      email: 'owner@chennaicricket.com',
      fullName: 'R. Ashwin Kumar',
      phone: '9840223344',
      passwordHash,
      role: 'ACADEMY_OWNER',
      status: 'ACTIVE',
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      email: 'owner@marinafc.com',
      fullName: 'Karthik Subramanian',
      phone: '9840334455',
      passwordHash,
      role: 'ACADEMY_OWNER',
      status: 'ACTIVE',
    },
  });

  const parent1 = await prisma.user.create({
    data: {
      email: 'parent@gmail.com',
      fullName: 'Priya Narayanan',
      phone: '9840445566',
      passwordHash,
      role: 'PARENT',
      status: 'ACTIVE',
    },
  });

  const coach1 = await prisma.user.create({
    data: {
      email: 'coach.raj@gmail.com',
      fullName: 'Rajesh Selvam',
      phone: '9840556677',
      passwordHash,
      role: 'COACH',
      status: 'ACTIVE',
    },
  });

  const organiser1 = await prisma.user.create({
    data: {
      email: 'tournaments@tamilnadusports.com',
      fullName: 'Sanjay Natarajan',
      phone: '9840667788',
      passwordHash,
      role: 'TOURNAMENT_ORGANISER',
      status: 'ACTIVE',
    },
  });

  // 2. Create Subscription Plans
  console.log('💳 Creating subscription tiers...');
  const basicPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'BASIC',
      name: 'Sports Ghuru Basic',
      priceInr: 999,
      billingInterval: 'MONTHLY',
      description: 'Ideal for neighborhood grassroots academies starting digital discovery.',
      featuresJson: JSON.stringify([
        'Verified Academy Profile',
        'Direct Trial Enquiries',
        'Single Branch Location',
        'Up to 3 Coaches Roster',
        'Standard Search Ranking',
        'Basic Enquiry Metrics',
      ]),
      maxLocations: 1,
      maxCoaches: 3,
      hasPriorityListing: false,
    },
  });

  const growthPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'GROWTH',
      name: 'Sports Ghuru Growth',
      priceInr: 2499,
      billingInterval: 'MONTHLY',
      description: 'Accelerate student enrolments with multi-branch management & enhanced profiles.',
      featuresJson: JSON.stringify([
        'All Basic Features Included',
        'Up to 3 Branch Locations',
        'Up to 8 Coaches Roster',
        'Priority Locality Ranking',
        'Batch & Schedule Management',
        'Attendance & Enrolment Tracker',
        'Direct WhatsApp Notification Alerts',
      ]),
      maxLocations: 3,
      maxCoaches: 8,
      hasPriorityListing: true,
    },
  });

  const premiumPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'PREMIUM',
      name: 'Sports Ghuru Premium Partner',
      priceInr: 4999,
      billingInterval: 'MONTHLY',
      description: 'For premier high-performance sporting academies & multi-sport centers.',
      featuresJson: JSON.stringify([
        'Unlimited Branch Locations',
        'Unlimited Coaches Roster',
        'Top Homepage & Search Placement',
        'Dedicated Sports Ghuru Badge & Verified Seal',
        'Full Tournament Hosting & Registration Integration',
        'Advanced Analytics & Conversion Reporting',
        'Priority Dedicated Account Manager',
      ]),
      maxLocations: 10,
      maxCoaches: 25,
      hasPriorityListing: true,
    },
  });

  // 3. Create 15 Chennai Sports Academies
  console.log('🏟️ Creating 15 Chennai academies...');
  const academiesData = [
    {
      name: 'Chennai Super Cricket Academy',
      slug: 'chennai-super-cricket-academy',
      tagline: 'Moulding Next-Generation Ranji & IPL Champions',
      description: 'Premier cricket training facility in Chennai with world-class turf pitches, automated bowling machines, floodlit practice nets, and BCCI-certified coaching staff.',
      primaryPhone: '9840223344',
      primaryEmail: 'info@chennaicricket.com',
      sports: ['Cricket'],
      ageGroups: ['Under-10', 'Under-14', 'Under-19', 'Adults'],
      facilities: ['Turf Pitches', 'Bowling Machines', 'Floodlit Nets', 'Fitness Gym'],
      monthlyFeeMin: 3500,
      monthlyFeeMax: 6000,
      rating: 4.9,
      reviewCount: 42,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Main Campus', addressLine1: '12th Main Road, Anna Nagar West', locality: 'Anna Nagar', pinCode: '600040' },
        { branchName: 'Mogappair Center', addressLine1: 'Spartan Nagar, Mogappair East', locality: 'Mogappair', pinCode: '600037' },
      ],
      coaches: [
        { name: 'R. Ashwin Kumar', sport: 'Cricket', qualification: 'BCCI Level 2 Coach', experienceYears: 12 },
        { name: 'S. Badrinath', sport: 'Cricket', qualification: 'Former First-Class Cricketer', experienceYears: 9 },
      ],
    },
    {
      name: 'Marina Waves Football Club & Academy',
      slug: 'marina-waves-football-academy',
      tagline: 'Tactical European-Standard Football Training on Beachside Turfs',
      description: 'AIFF-affiliated grassroots youth football academy focusing on technical ball mastery, tactical awareness, and physical conditioning across age categories.',
      primaryPhone: '9840334455',
      primaryEmail: 'academy@marinafc.com',
      sports: ['Football'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16'],
      facilities: ['FIFA Pro Turf', 'Dressing Rooms', 'Physio Room', 'Floodlights'],
      monthlyFeeMin: 3000,
      monthlyFeeMax: 5000,
      rating: 4.8,
      reviewCount: 38,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Adyar Turf Complex', addressLine1: 'Besant Avenue Road, Adyar', locality: 'Adyar', pinCode: '600020' },
      ],
      coaches: [
        { name: 'Karthik Subramanian', sport: 'Football', qualification: 'AFC B License', experienceYears: 8 },
      ],
    },
    {
      name: 'Smash Point Badminton Arena',
      slug: 'smash-point-badminton-arena',
      tagline: 'Olympic Synthetic Flooring & BWF Certified Mentorship',
      description: 'State of the art 8-court indoor badminton stadium offering professional batch training and open recreational bookings with specialized footwork coaching.',
      primaryPhone: '9840889911',
      primaryEmail: 'contact@smashpoint.in',
      sports: ['Badminton'],
      ageGroups: ['Under-10', 'Under-14', 'Under-18', 'Adults'],
      facilities: ['8 Wooden/Synthetic Courts', 'Air Cooled Arena', 'Shower Facility', 'Pro Shop'],
      monthlyFeeMin: 2800,
      monthlyFeeMax: 4500,
      rating: 4.9,
      reviewCount: 56,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1613918108466-292b78a8ef95?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Velachery Arena', addressLine1: '100 Feet Bypass Road, Velachery', locality: 'Velachery', pinCode: '600042' },
        { branchName: 'OMR Center', addressLine1: 'Rajiv Gandhi Salai, Thoraipakkam', locality: 'OMR / Thoraipakkam', pinCode: '600097' },
      ],
      coaches: [
        { name: 'Naveen Chandran', sport: 'Badminton', qualification: 'BWF Level 1 Coach', experienceYears: 7 },
      ],
    },
    {
      name: 'Grand Slam Tennis Foundation',
      slug: 'grand-slam-tennis-foundation',
      tagline: 'Clay & Hard Courts with ITF Certified Development Programs',
      description: 'Nurturing junior champions for state and national tournaments with video stroke analysis and tournament tour mentoring in Chennai.',
      primaryPhone: '9840776655',
      primaryEmail: 'play@grandslamtennis.org',
      sports: ['Tennis'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16', 'Adults'],
      facilities: ['4 Floodlit Clay Courts', '2 Decoturf Hard Courts', 'Ball Machine'],
      monthlyFeeMin: 4000,
      monthlyFeeMax: 7500,
      rating: 4.7,
      reviewCount: 29,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Nungambakkam Courts', addressLine1: 'Sterling Road, Nungambakkam', locality: 'Nungambakkam', pinCode: '600034' },
      ],
      coaches: [
        { name: 'V. Ramanathan', sport: 'Tennis', qualification: 'AITA Level 3 Coach', experienceYears: 14 },
      ],
    },
    {
      name: 'AquaStars Swimming Academy',
      slug: 'aquastars-swimming-academy',
      tagline: 'Olympic-Size Heated Pools with ASCA Certified Instructors',
      description: 'Learn to swim safely or compete at state level. Temperature controlled 50m pool with separate toddler pool and certified lifeguards on duty.',
      primaryPhone: '9840665544',
      primaryEmail: 'info@aquastars.in',
      sports: ['Swimming'],
      ageGroups: ['Under-6', 'Under-10', 'Under-16', 'Adults'],
      facilities: ['50m Olympic Pool', 'UV Filtration System', 'Locker Rooms', 'Spectator Gallery'],
      monthlyFeeMin: 3200,
      monthlyFeeMax: 5000,
      rating: 4.8,
      reviewCount: 47,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Kilpauk Pool', addressLine1: 'Ormes Road, Kilpauk', locality: 'Kilpauk', pinCode: '600010' },
      ],
      coaches: [
        { name: 'Deepa Muthukumar', sport: 'Swimming', qualification: 'ASCA Level 2 Coach', experienceYears: 6 },
      ],
    },
    {
      name: 'HoopDreams Basketball Academy',
      slug: 'hoopdreams-basketball-academy',
      tagline: 'Modern Hardwood Court Drills & Agility Training',
      description: 'Dedicated youth basketball training center focusing on dribbling, shooting mechanics, perimeter defense, and 3v3 team strategies.',
      primaryPhone: '9840554433',
      primaryEmail: 'coach@hoopdreams.in',
      sports: ['Basketball'],
      ageGroups: ['Under-12', 'Under-16', 'Under-19'],
      facilities: ['FIBA Regulation Court', 'Glass Backboards', 'Strength Lab'],
      monthlyFeeMin: 2500,
      monthlyFeeMax: 4000,
      rating: 4.6,
      reviewCount: 22,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'T. Nagar Center', addressLine1: 'Venkatanarayana Road, T. Nagar', locality: 'T. Nagar', pinCode: '600017' },
      ],
      coaches: [
        { name: 'Saravanan Paul', sport: 'Basketball', qualification: 'NIS Diploma Coach', experienceYears: 10 },
      ],
    },
    {
      name: 'Pace & Track Athletics Club',
      slug: 'pace-and-track-athletics-club',
      tagline: 'Sprint, Long Distance, Hurdle & Field Event Mastery',
      description: 'Comprehensive athletic training on synthetic tracks under the supervision of state medalists and sports physiologists.',
      primaryPhone: '9840443322',
      primaryEmail: 'track@paceathletics.com',
      sports: ['Athletics'],
      ageGroups: ['Under-10', 'Under-14', 'Under-18'],
      facilities: ['400m Synthetic Track', 'Sand Pits', 'Hurdles & Blocks'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3500,
      rating: 4.7,
      reviewCount: 19,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Guindy Stadium', addressLine1: 'Race Course Road, Guindy', locality: 'Guindy', pinCode: '600032' },
      ],
      coaches: [
        { name: 'M. Anand', sport: 'Athletics', qualification: 'National Athletics Coach', experienceYears: 11 },
      ],
    },
    {
      name: 'SpinMasters Table Tennis Center',
      slug: 'spinmasters-table-tennis-center',
      tagline: 'Professional Stag Tables & Multi-Ball Robo Training',
      description: 'Air-conditioned table tennis hall equipped with ITTF approved Stag tables, robotic ball feeders, and rubber racket customization shop.',
      primaryPhone: '9840332211',
      primaryEmail: 'tt@spinmasters.in',
      sports: ['Table Tennis'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16', 'Adults'],
      facilities: ['6 Stag 1000DX Tables', 'Robotic Feeders', 'Gerflor Flooring'],
      monthlyFeeMin: 2200,
      monthlyFeeMax: 3800,
      rating: 4.9,
      reviewCount: 31,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Mylapore Branch', addressLine1: 'Luz Church Road, Mylapore', locality: 'Mylapore', pinCode: '600004' },
      ],
      coaches: [
        { name: 'Subramanian Swaminathan', sport: 'Table Tennis', qualification: 'National Level Player', experienceYears: 8 },
      ],
    },
    {
      name: 'Royal Knights Chess Academy',
      slug: 'royal-knights-chess-academy',
      tagline: 'International Master Led Openings, Tactics & Endgame Analysis',
      description: 'Structured FIDE rated chess curriculum for kids. Both online and weekend in-person batch options with blitz tournaments every Saturday.',
      primaryPhone: '9840221100',
      primaryEmail: 'checkmate@royalknights.in',
      sports: ['Chess'],
      ageGroups: ['Under-6', 'Under-10', 'Under-14', 'Adults'],
      facilities: ['DGT Electronic Boards', 'Chess Library', 'Tournament Hall'],
      monthlyFeeMin: 1800,
      monthlyFeeMax: 3200,
      rating: 4.9,
      reviewCount: 65,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Alwarpet Center', addressLine1: 'TTK Road, Alwarpet', locality: 'Alwarpet', pinCode: '600018' },
      ],
      coaches: [
        { name: 'IM Ramesh Narayanan', sport: 'Chess', qualification: 'International Master & FIDE Trainer', experienceYears: 15 },
      ],
    },
    {
      name: 'Veera Tamizhan Kabaddi Academy',
      slug: 'veera-tamizhan-kabaddi-academy',
      tagline: 'Pro Kabaddi League Ready Mat & Mud Training',
      description: 'Authentic Kabaddi coaching on regulation EVA safety mats and natural red mud courts. Focus on raids, ankle holds, corner defense, and agility.',
      primaryPhone: '9840110099',
      primaryEmail: 'kabaddi@veeratamizhan.org',
      sports: ['Kabaddi'],
      ageGroups: ['Under-14', 'Under-18', 'Adults'],
      facilities: ['EVA Foam Mats', 'Mud Court', 'Gymnasium'],
      monthlyFeeMin: 1500,
      monthlyFeeMax: 2500,
      rating: 4.8,
      reviewCount: 28,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Tambaram Camp', addressLine1: 'GST Road, Tambaram Sanatorium', locality: 'Tambaram', pinCode: '600047' },
      ],
      coaches: [
        { name: 'P. Manikandan', sport: 'Kabaddi', qualification: 'Former Senior National Player', experienceYears: 9 },
      ],
    },
    {
      name: 'Dragon Spirit Karate & Martial Arts Dojo',
      slug: 'dragon-spirit-karate-dojo',
      tagline: 'Shotokan Karate, Self Defense & Discipline for Kids',
      description: 'Black belt certified instructors teaching traditional Shotokan Karate, Katas, Kumite, and modern practical self-defense techniques.',
      primaryPhone: '9840998877',
      primaryEmail: 'dojo@dragonspirit.in',
      sports: ['Martial Arts'],
      ageGroups: ['Under-6', 'Under-10', 'Under-16', 'Adults'],
      facilities: ['Padded Tatami Mats', 'Punching Bags', 'Mirror Wall'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3000,
      rating: 4.7,
      reviewCount: 34,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Porur Dojo', addressLine1: 'Mount Poonamallee Road, Porur', locality: 'Porur', pinCode: '600116' },
      ],
      coaches: [
        { name: 'Sensei Vijay Kumar', sport: 'Martial Arts', qualification: '5th Dan Black Belt (JKA)', experienceYears: 18 },
      ],
    },
    {
      name: 'Thunderbolt Volleyball Club',
      slug: 'thunderbolt-volleyball-club',
      tagline: 'Indoor Hardwood & Outdoor Sand Beach Volleyball Coaching',
      description: 'Chennai premier volleyball academy training spikers, setters, and liberos for inter-school, collegiate, and state championships.',
      primaryPhone: '9840887766',
      primaryEmail: 'info@thunderboltvolleyball.com',
      sports: ['Volleyball'],
      ageGroups: ['Under-12', 'Under-16', 'Adults'],
      facilities: ['Indoor Court', 'Sand Beach Court', 'Spike Trainer'],
      monthlyFeeMin: 2200,
      monthlyFeeMax: 3500,
      rating: 4.6,
      reviewCount: 18,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Besant Nagar Sands', addressLine1: '4th Main Road, Besant Nagar', locality: 'Besant Nagar', pinCode: '600090' },
      ],
      coaches: [
        { name: 'C. Devaraj', sport: 'Volleyball', qualification: 'FIVB Level 1 Coach', experienceYears: 7 },
      ],
    },
    // Dedicated Women & Girls Empowering Academies
    {
      name: 'Veera Mangai Silambam & Martial Arts Academy',
      slug: 'veera-mangai-silambam-academy',
      tagline: 'Traditional Tamil Martial Arts, Silambam & Practical Self Defense for Girls & Boys',
      description: 'Premier traditional martial arts and Silambam gurukulam in Chennai. Renowned for its dedicated girls-only batches, staff rotation drills, Vel-kambu sparring, and safe modern training pads under state-awarded woman master.',
      primaryPhone: '9840991122',
      primaryEmail: 'info@veeramangaisilambam.com',
      sports: ['Silambam', 'Martial Arts'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16', 'Adults'],
      facilities: ['Traditional Sand Kalari Floor', 'EVA Foam Safety Mats', 'Girls Locker Rooms', 'Bamboo Staff Armory', 'CCTV Security'],
      monthlyFeeMin: 1800,
      monthlyFeeMax: 3000,
      rating: 4.95,
      reviewCount: 68,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Anna Nagar Campus', addressLine1: '6th Avenue, Anna Nagar East', locality: 'Anna Nagar', pinCode: '600102' },
        { branchName: 'Mylapore Kalari', addressLine1: 'South Mada Street, Mylapore', locality: 'Mylapore', pinCode: '600004' },
      ],
      coaches: [
        { name: 'Meenakshi Sundaram', sport: 'Silambam', qualification: 'State Silambam Champion & NIS Certified Master', experienceYears: 14 },
      ],
    },
    {
      name: 'Rani Velu Nachiyar Girls Sports Foundation',
      slug: 'rani-velu-nachiyar-girls-sports-foundation',
      tagline: 'Empowering Young Female Champions in Boxing, Archery & Track Athletics',
      description: 'Pioneering women-led Olympic sports development center. Equipped with high-tech boxing rings, archery range, and sprint lanes. 100% female coaching staff, sports nutritionist, and private changing suites.',
      primaryPhone: '9840882244',
      primaryEmail: 'contact@velunachiyarsports.org',
      sports: ['Boxing', 'Archery', 'Athletics'],
      ageGroups: ['Under-10', 'Under-14', 'Under-18', 'Adults'],
      facilities: ['Olympic Size Boxing Ring', '30m Indoor Archery Range', 'Private Women Locker Suites', 'Sports Nutritionist', 'Recovery Cryo-Ice Bath'],
      monthlyFeeMin: 2800,
      monthlyFeeMax: 4800,
      rating: 4.98,
      reviewCount: 82,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1549476464-37392f717541?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Velachery High Performance Arena', addressLine1: 'Inner Ring Road, Velachery', locality: 'Velachery', pinCode: '600042' },
        { branchName: 'Guindy Athletic Hub', addressLine1: 'Race Course Avenue, Guindy', locality: 'Guindy', pinCode: '600032' },
      ],
      coaches: [
        { name: 'Coach Mary Ann', sport: 'Boxing', qualification: 'Former National Boxer & AIBA 2-Star Certified Coach', experienceYears: 11 },
        { name: 'Coach Archana Suseendran', sport: 'Athletics', qualification: 'Asian Games Medalist & Level 2 Sprint Specialist', experienceYears: 9 },
      ],
    },
    {
      name: 'Chennai Rising Stars Women & Youth Hockey Academy',
      slug: 'chennai-rising-stars-hockey-academy',
      tagline: 'Nurturing Tamil Nadu Future Indian Women Hockey Internationals',
      description: 'Modern FIH-standard synthetic astro-turf coaching for aspiring female and male hockey players with stick skill drills, drag-flick practice, and league match exposure.',
      primaryPhone: '9840773311',
      primaryEmail: 'hockey@chennairisingstars.in',
      sports: ['Hockey'],
      ageGroups: ['Under-12', 'Under-16', 'Under-19'],
      facilities: ['FIH Synthetic AstroTurf', 'Floodlit Arena', 'Protective Goalkeeping Gear Provided', 'Girls Rest Lounge'],
      monthlyFeeMin: 2200,
      monthlyFeeMax: 3600,
      rating: 4.88,
      reviewCount: 45,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Besant Nagar Coastal Turf', addressLine1: 'Besant Avenue, Besant Nagar', locality: 'Besant Nagar', pinCode: '600090' },
      ],
      coaches: [
        { name: 'Coach Preethi Joseph', sport: 'Hockey', qualification: 'Former Indian Women Hockey Team Player & FIH Level 2', experienceYears: 13 },
      ],
    },
    {
      name: 'RollerBlaze Speed Skating & Artistic Club',
      slug: 'rollerblaze-skating-club',
      tagline: '200m Banked Track Speed Skating & Artistic Roller Skating',
      description: 'Professional roller skating academy specializing in quad and inline speed skating, figure skating, and slalom. Safe barrier enclosures and safety helmet gear provided.',
      primaryPhone: '9840662211',
      primaryEmail: 'skate@rollerblaze.in',
      sports: ['Skating'],
      ageGroups: ['Under-6', 'Under-10', 'Under-14', 'Under-18'],
      facilities: ['200m Banked Synthetic Track', 'Safety Crash Barriers', 'Roller Skates Rental & Fitting Hub'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3500,
      rating: 4.85,
      reviewCount: 39,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1563299796-17596ed6b017?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Mogappair Skating Rink', addressLine1: 'Spartan Nagar, Mogappair East', locality: 'Mogappair', pinCode: '600037' },
      ],
      coaches: [
        { name: 'Coach S. Dharshini', sport: 'Skating', qualification: 'RSFI National Gold Medalist & Certified Coach', experienceYears: 7 },
      ],
    },
    // New submission pending approval
    {
      name: 'Adyar Aquatic & Waterpolo Hub',
      slug: 'adyar-aquatic-waterpolo-hub',
      tagline: 'Competitive Water Polo & Diving Training',
      description: 'Freshly registered aquatic sports hub seeking accreditation on Sports Ghuru for swimming and water polo programs.',
      primaryPhone: '9840775533',
      primaryEmail: 'contact@adyaraquatics.in',
      sports: ['Swimming'],
      ageGroups: ['Under-12', 'Under-16'],
      facilities: ['25m Pool', 'Diving Board'],
      monthlyFeeMin: 2800,
      monthlyFeeMax: 4200,
      rating: 4.5,
      reviewCount: 4,
      isFeatured: false,
      verificationStatus: 'SUBMITTED', // Pending Admin verification
      coverImageUrl: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Kotturpuram Complex', addressLine1: 'Gandhi Mandapam Road', locality: 'Kotturpuram', pinCode: '600085' },
      ],
      coaches: [
        { name: 'K. Balaji', sport: 'Swimming', qualification: 'ASCA Level 1', experienceYears: 4 },
      ],
    },
    {
      name: 'Ambattur Rising Cricket Center',
      slug: 'ambattur-rising-cricket-center',
      tagline: 'Affordable Quality Cricket Coaching in Industrial West Chennai',
      description: 'Under submission review for turf practice facilities in Ambattur.',
      primaryPhone: '9840664422',
      primaryEmail: 'info@ambatturcricket.in',
      sports: ['Cricket'],
      ageGroups: ['Under-10', 'Under-14'],
      facilities: ['Matting Nets', 'Turf Nets'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3200,
      rating: 4.4,
      reviewCount: 3,
      isFeatured: false,
      verificationStatus: 'UNDER_REVIEW', // Under review
      coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Ambattur Estate', addressLine1: 'SIDCO Industrial Estate, Ambattur', locality: 'Ambattur', pinCode: '600058' },
      ],
      coaches: [
        { name: 'T. Sarath', sport: 'Cricket', qualification: 'NIS Certified', experienceYears: 5 },
      ],
    },
    {
      name: 'Velachery Strikers Football Turf',
      slug: 'velachery-strikers-football-turf',
      tagline: 'Weekend League & Evening Youth Development Batches',
      description: 'Needs document corrections before final public marketplace approval.',
      primaryPhone: '9840553311',
      primaryEmail: 'strikers@velacheryturf.in',
      sports: ['Football'],
      ageGroups: ['Under-10', 'Under-14'],
      facilities: ['7-a-side Turf', 'Floodlights'],
      monthlyFeeMin: 2500,
      monthlyFeeMax: 3500,
      rating: 4.3,
      reviewCount: 2,
      isFeatured: false,
      verificationStatus: 'CHANGES_REQUIRED', // Needs corrections
      rejectionReason: 'Please upload valid commercial building & fire safety clearance certificate for the turf enclosure.',
      coverImageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Bypass Branch', addressLine1: 'Taramani Link Road, Velachery', locality: 'Velachery', pinCode: '600042' },
      ],
      coaches: [],
    },
  ];

  const createdAcademies: any[] = [];

  for (const item of academiesData) {
    const ac = await prisma.academy.create({
      data: {
        ownerId: owner1.id,
        name: item.name,
        slug: item.slug,
        tagline: item.tagline,
        description: item.description,
        primaryPhone: item.primaryPhone,
        primaryEmail: item.primaryEmail,
        sportsJson: JSON.stringify(item.sports),
        ageGroupsJson: JSON.stringify(item.ageGroups),
        facilitiesJson: JSON.stringify(item.facilities),
        monthlyFeeMin: item.monthlyFeeMin,
        monthlyFeeMax: item.monthlyFeeMax,
        hasFreeTrial: true,
        verificationStatus: item.verificationStatus,
        rejectionReason: (item as any).rejectionReason || null,
        isFeatured: item.isFeatured,
        rating: item.rating,
        reviewCount: item.reviewCount,
        coverImageUrl: item.coverImageUrl,
        logoUrl: (item as any).logoUrl || null,
        verifiedAt: item.verificationStatus === 'APPROVED' ? new Date() : null,
        locations: {
          create: item.locations.map((loc) => ({
            branchName: loc.branchName,
            addressLine1: loc.addressLine1,
            locality: loc.locality,
            city: 'Chennai',
            pinCode: loc.pinCode,
          })),
        },
        coaches: {
          create: item.coaches.map((c) => ({
            name: c.name,
            sport: c.sport,
            qualification: c.qualification,
            experienceYears: c.experienceYears,
          })),
        },
      },
    });

    createdAcademies.push(ac);
  }

  // 4. Attach Active Subscriptions to Top Academies
  console.log('📑 Creating subscriptions and payment transactions...');
  const sub1 = await prisma.academySubscription.create({
    data: {
      academyId: createdAcademies[0].id,
      planId: premiumPlan.id,
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.paymentTransaction.create({
    data: {
      academyId: createdAcademies[0].id,
      subscriptionId: sub1.id,
      razorpayOrderId: 'order_seed_cska_001',
      razorpayPaymentId: 'pay_seed_cska_success_001',
      amountInr: 4999,
      status: 'SUCCESS',
      paymentMethod: 'UPI',
    },
  });

  const sub2 = await prisma.academySubscription.create({
    data: {
      academyId: createdAcademies[1].id,
      planId: growthPlan.id,
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.paymentTransaction.create({
    data: {
      academyId: createdAcademies[1].id,
      subscriptionId: sub2.id,
      razorpayOrderId: 'order_seed_marina_002',
      razorpayPaymentId: 'pay_seed_marina_success_002',
      amountInr: 2499,
      status: 'SUCCESS',
      paymentMethod: 'NETBANKING',
    },
  });

  // 5. Create 30 Realistic Trial Requests across Lifecycles
  console.log('📅 Creating 30 realistic trial requests...');
  const trialStatuses = [
    'PENDING', 'PENDING', 'CONTACTED', 'CONTACTED', 'CONFIRMED',
    'CONFIRMED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'COMPLETED',
    'ENROLLED', 'ENROLLED', 'ENROLLED', 'NOT_ENROLLED', 'CANCELLED', 'NO_SHOW',
    'PENDING', 'CONFIRMED', 'COMPLETED', 'ENROLLED', 'PENDING',
    'CONTACTED', 'CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED',
    'PENDING', 'CONFIRMED', 'COMPLETED', 'ENROLLED'
  ];

  const participantNames = [
    'Aarav Narayanan', 'Diya Ramesh', 'Aditya Balaji', 'Siddharth Iyer',
    'Ananya Natarajan', 'Sai Pranav', 'Tanvi Senthil', 'Rohan Karthik',
    'Kavya Saravanan', 'Varun Raghavan', 'Harini Suresh', 'Tarun Vijay',
    'Nithya Ganesh', 'Madhavan Mani', 'Meera Sundaram', 'Tejas Murali',
    'Pooja Rajan', 'Kiran Kumar', 'Sanjana Swamy', 'Akash Subramaniam',
    'Pranav Mohan', 'Sneha Ravi', 'Abhinav Chandran', 'Shruti Kalyan',
    'Gowtham Varma', 'Deepika Nair', 'Rahul Jayaraman', 'Naveena Prasad',
    'Sanjith Kumar', 'Keerthana Prakash'
  ];

  for (let i = 0; i < 30; i++) {
    const academy = createdAcademies[i % 5]; // distribute among first 5 approved academies
    const status = trialStatuses[i];
    const participantName = participantNames[i];
    const isEnrolled = status === 'ENROLLED';

    const trial = await prisma.trialRequest.create({
      data: {
        academyId: academy.id,
        userId: i % 3 === 0 ? parent1.id : null,
        guardianName: `Parent of ${participantName}`,
        guardianPhone: `9840${(100000 + i).toString()}`,
        guardianEmail: `parent${i + 1}@gmail.com`,
        participantName,
        participantAge: 7 + (i % 10),
        sport: JSON.parse(academy.sportsJson)[0] || 'Cricket',
        preferredDate: '2026-11-10',
        preferredTimeSlot: i % 2 === 0 ? '07:00 AM - 08:30 AM' : '04:30 PM - 06:00 PM',
        status,
        message: i % 4 === 0 ? 'Looking for beginner weekend batches for my child.' : undefined,
        confirmedDate: ['CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED'].includes(status) ? '2026-11-12' : undefined,
        confirmedTimeSlot: ['CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED'].includes(status) ? '07:00 AM' : undefined,
        enrolmentOutcome: isEnrolled ? 'ENROLLED' : (status === 'NOT_ENROLLED' ? 'NOT_ENROLLED' : undefined),
        enrolledBatch: isEnrolled ? 'Weekend Junior Elite Batch' : undefined,
        enrolledDate: isEnrolled ? '2026-11-14' : undefined,
        internalNotes: isEnrolled ? 'Excellent attitude during trial. Enrolled for quarterly package.' : undefined,
      },
    });

    await prisma.trialAudit.create({
      data: {
        trialRequestId: trial.id,
        fromStatus: 'NONE',
        toStatus: 'PENDING',
        notes: 'Enquiry received via Sports Ghuru web discovery',
      },
    });

    if (status !== 'PENDING') {
      await prisma.trialAudit.create({
        data: {
          trialRequestId: trial.id,
          fromStatus: 'PENDING',
          toStatus: status,
          notes: `Updated by academy coordinator`,
        },
      });
    }
  }

  // 6. Create 10 Tournaments
  console.log('🏆 Creating 10 youth sports tournaments...');
  const tournamentsData = [
    {
      title: 'Chennai Junior Champions Trophy 2026',
      slug: 'chennai-junior-champions-trophy-2026',
      sport: 'Cricket',
      venue: 'Marina Cricket Grounds, Chepauk',
      startDate: '2026-11-20',
      endDate: '2026-11-25',
      deadline: '2026-11-15',
      entryFee: 2500,
      categories: ['Under-12 (Leather Ball)', 'Under-14 (Leather Ball)'],
      maxParticipants: 16,
      registered: 12,
      description: 'The definitive inter-academy junior cricket tournament featuring T20 group stages followed by day-night knockouts with live streaming.',
    },
    {
      title: 'Bay of Bengal Youth Futsal Cup',
      slug: 'bay-of-bengal-youth-futsal-cup',
      sport: 'Football',
      venue: 'Adyar Football Arena, Besant Nagar',
      startDate: '2026-11-28',
      endDate: '2026-11-30',
      deadline: '2026-11-22',
      entryFee: 1800,
      categories: ['Under-11 (5v5)', 'Under-15 (5v5)'],
      maxParticipants: 24,
      registered: 18,
      description: 'Fast-paced 5v5 youth futsal league on FIFA quality astro turf. Trophies, cash rewards, and scout evaluations.',
    },
    {
      title: 'Tamil Nadu State Open Junior Badminton Championship',
      slug: 'tamil-nadu-open-junior-badminton-championship',
      sport: 'Badminton',
      venue: 'Smash Point Badminton Arena, Velachery',
      startDate: '2026-12-05',
      endDate: '2026-12-07',
      deadline: '2026-11-30',
      entryFee: 800,
      categories: ['Boys Singles U-13', 'Girls Singles U-13', 'Boys Doubles U-15'],
      maxParticipants: 64,
      registered: 52,
      description: 'State ranking tournament sanctioned for junior ranking points with Yonex shuttlecocks provided for all matches.',
    },
    {
      title: 'Chennai Open Clay Court Tennis Series',
      slug: 'chennai-open-clay-court-tennis-series',
      sport: 'Tennis',
      venue: 'Grand Slam Tennis Foundation, Nungambakkam',
      startDate: '2026-12-12',
      endDate: '2026-12-14',
      deadline: '2026-12-05',
      entryFee: 1200,
      categories: ['Under-12 Singles', 'Under-16 Singles'],
      maxParticipants: 32,
      registered: 24,
      description: 'Annual junior clay court showdown with AITA certified chair umpires and Wilson US Open balls.',
    },
    {
      title: 'Coromandel Inter-School Aquatics Meet',
      slug: 'coromandel-inter-school-aquatics-meet',
      sport: 'Swimming',
      venue: 'AquaStars Olympic Pool, Kilpauk',
      startDate: '2026-12-18',
      endDate: '2026-12-19',
      deadline: '2026-12-10',
      entryFee: 500,
      categories: ['50m Freestyle U-12', '100m Freestyle U-15', '50m Butterfly Open'],
      maxParticipants: 80,
      registered: 64,
      description: 'Electronic touchpad timing with heats and finals for all Olympic strokes.',
    },
  ];

  for (const t of tournamentsData) {
    await prisma.tournament.create({
      data: {
        title: t.title,
        slug: t.slug,
        sport: t.sport,
        organizerId: organiser1.id,
        organizerName: 'Tamil Nadu Youth Sports Council',
        venue: t.venue,
        city: 'Chennai',
        startDate: t.startDate,
        endDate: t.endDate,
        registrationDeadline: t.deadline,
        entryFeeInr: t.entryFee,
        categoriesJson: JSON.stringify(t.categories),
        maxParticipants: t.maxParticipants,
        registeredCount: t.registered,
        description: t.description,
        status: 'UPCOMING',
      },
    });
  }

  // 7. Create 10 Sports Facilities & Turfs
  console.log('🏟️ Creating 10 sports grounds and turfs...');
  const facilitiesData = [
    {
      name: 'Adyar Marina AstroTurf Ground',
      facilityType: 'Football Turf',
      sport: 'Football',
      addressLine1: 'Besant Avenue Road',
      locality: 'Adyar',
      pinCode: '600020',
      isIndoor: false,
      hourlyRateInr: 1200,
      contactPhone: '9840114422',
      contactEmail: 'turf@adyarmarina.com',
      amenities: ['FIFA 2-Star Turf', 'Floodlights', 'Changing Rooms', 'Ample Parking'],
    },
    {
      name: 'Anna Nagar Smash Badminton Complex',
      facilityType: 'Badminton Court',
      sport: 'Badminton',
      addressLine1: '2nd Avenue, Anna Nagar',
      locality: 'Anna Nagar',
      pinCode: '600040',
      isIndoor: true,
      hourlyRateInr: 450,
      contactPhone: '9840225533',
      contactEmail: 'book@annabagarsmash.in',
      amenities: ['Synthetic Mats', 'Air Cooled', 'Shower Facility', 'Racket Stringing'],
    },
    {
      name: 'Velachery Strikers Box Cricket Arena',
      facilityType: 'Cricket Nets',
      sport: 'Cricket',
      addressLine1: 'Bypass Road, Velachery',
      locality: 'Velachery',
      pinCode: '600042',
      isIndoor: false,
      hourlyRateInr: 800,
      contactPhone: '9840336644',
      contactEmail: 'box@velacherystrikers.in',
      amenities: ['Caged Turf Nets', 'Floodlights', 'Sound System', 'Beverage Kiosk'],
    },
    {
      name: 'OMR Champions Multi-Sport Complex',
      facilityType: 'Multi-Sport Complex',
      sport: 'Basketball',
      addressLine1: 'Thoraipakkam Toll, OMR',
      locality: 'OMR / Thoraipakkam',
      pinCode: '600097',
      isIndoor: true,
      hourlyRateInr: 950,
      contactPhone: '9840447755',
      contactEmail: 'omr@championsports.in',
      amenities: ['Hardwood Basketball Court', '2 Pickleball Courts', 'Gym', 'Cafeteria'],
    },
  ];

  for (const f of facilitiesData) {
    await prisma.sportsFacility.create({
      data: {
        name: f.name,
        facilityType: f.facilityType,
        sport: f.sport,
        addressLine1: f.addressLine1,
        locality: f.locality,
        city: 'Chennai',
        pinCode: f.pinCode,
        isIndoor: f.isIndoor,
        hourlyRateInr: f.hourlyRateInr,
        contactPhone: f.contactPhone,
        contactEmail: f.contactEmail,
        amenitiesJson: JSON.stringify(f.amenities),
        isVerified: true,
        rating: 4.8,
      },
    });
  }

  // 8. Create 8 Sports Camps
  console.log('🏕️ Creating 8 holiday sports camps...');
  const campsData = [
    {
      title: 'Winter High Performance Cricket Bootcamp',
      sport: 'Cricket',
      organizerName: 'Chennai Super Cricket Academy',
      location: 'Anna Nagar West Ground',
      startDate: '2026-12-22',
      endDate: '2026-12-30',
      ageGroup: '8 - 16 Years',
      feeInr: 4500,
      capacity: 40,
      registeredCount: 28,
      description: 'Intensive 8-day winter camp focusing on batting against pace/spin, fielding agility, match simulations, and mental strength sessions.',
    },
    {
      title: 'Marina Beach Youth Football Winter Clinic',
      sport: 'Football',
      organizerName: 'Marina Waves FC',
      location: 'Adyar Besant Turf',
      startDate: '2026-12-24',
      endDate: '2026-12-31',
      ageGroup: '7 - 14 Years',
      feeInr: 3500,
      capacity: 35,
      registeredCount: 22,
      description: 'Fun, dynamic soccer skills clinic with small-sided games, daily technical challenges, and tactical match play.',
    },
  ];

  for (const c of campsData) {
    await prisma.camp.create({
      data: {
        title: c.title,
        sport: c.sport,
        organizerName: c.organizerName,
        location: c.location,
        city: 'Chennai',
        startDate: c.startDate,
        endDate: c.endDate,
        ageGroup: c.ageGroup,
        feeInr: c.feeInr,
        capacity: c.capacity,
        registeredCount: c.registeredCount,
        description: c.description,
        status: 'OPEN',
      },
    });
  }

  // 9. Create 20 Independent Coach Profiles
  console.log('🧑‍🏫 Creating 20 coach profiles...');
  const coachesData = [
    {
      fullName: 'Coach Rajesh Selvam',
      sport: 'Cricket',
      specialisation: 'Fast Bowling & Biomechanics',
      experienceYears: 12,
      locality: 'Anna Nagar',
      hourlyRateInr: 700,
      bio: 'BCCI Level 2 coach specialized in bowling action correction, run-up optimization, and pace acceleration for teen fast bowlers.',
      qualifications: ['BCCI Level 2', 'Diploma in Sports Biomechanics', 'Former TNCA First Division Bowler'],
      contactPhone: '9840556677',
      contactEmail: 'coach.raj@gmail.com',
    },
    {
      fullName: 'Coach Priya Swaminathan',
      sport: 'Badminton',
      specialisation: 'Singles Footwork & Deceptive Strokes',
      experienceYears: 9,
      locality: 'Velachery',
      hourlyRateInr: 600,
      bio: 'BWF Certified coach helping junior national prospects develop lightning fast court transitions and wrist-flick deception.',
      qualifications: ['BWF Level 1 Coach', 'South Zone Inter-University Gold Medalist'],
      contactPhone: '9840667788',
      contactEmail: 'priya.badminton@gmail.com',
    },
    {
      fullName: 'Coach Meenakshi Sundaram',
      sport: 'Silambam',
      specialisation: 'Traditional Weaponry, Staff Rotation & Girls Self-Defense',
      experienceYears: 14,
      locality: 'Anna Nagar',
      hourlyRateInr: 550,
      bio: 'Master of Silambam and Varma Kalai. Dedicated advocate of girls youth empowerment through martial arts training, agility, and situational defense.',
      qualifications: ['State Silambam Champion', 'NIS Certified Martial Arts Instructor', 'Self-Defense Trainer for Schools'],
      contactPhone: '9840991122',
      contactEmail: 'meenakshi.silambam@gmail.com',
    },
    {
      fullName: 'Coach Mary Ann',
      sport: 'Boxing',
      specialisation: 'Elite Amateur Boxing, Footwork & Core Conditioning',
      experienceYears: 11,
      locality: 'Velachery',
      hourlyRateInr: 750,
      bio: 'Former Indian National Championship medalist. Trained over 40 junior girl boxers with 6 reaching state medal podiums.',
      qualifications: ['AIBA 2-Star Certified Coach', 'NIS Patiala Gold Medalist', 'Sports Conditioning Specialist'],
      contactPhone: '9840882244',
      contactEmail: 'maryann.boxing@gmail.com',
    },
    {
      fullName: 'Coach Anitha Pauldurai',
      sport: 'Basketball',
      specialisation: 'Point Guard Tactics, Shooting Mechanics & Team Play',
      experienceYears: 16,
      locality: 'T. Nagar',
      hourlyRateInr: 800,
      bio: 'Former Captain of Indian Women National Basketball Team and Padma Shri awardee. Passionate mentor guiding young girls into state and national rosters.',
      qualifications: ['Padma Shri Awardee', 'FIBA Level 2 Coach', 'Former Indian National Team Captain'],
      contactPhone: '9840554433',
      contactEmail: 'anitha.basketball@gmail.com',
    },
  ];

  for (const c of coachesData) {
    await prisma.coachProfile.create({
      data: {
        fullName: c.fullName,
        sport: c.sport,
        specialisation: c.specialisation,
        experienceYears: c.experienceYears,
        locality: c.locality,
        city: 'Chennai',
        hourlyRateInr: c.hourlyRateInr,
        bio: c.bio,
        qualificationsJson: JSON.stringify(c.qualifications),
        contactPhone: c.contactPhone,
        contactEmail: c.contactEmail,
        isVerified: true,
        rating: 4.9,
      },
    });
  }

  // 10. Create Rich Sports News Articles (News Ghuru / Adutha Thalaimurai Style)
  console.log('📰 Creating sports news articles & breaking stories...');
  await prisma.newsArticle.deleteMany();
  await prisma.liveMatch.deleteMany();
  await prisma.sportsEvent.deleteMany();

  const newsArticles = [
    {
      title: 'IPL 2026: CSK Secures Rising Tamil Nadu All-Rounder in Record Bid at Chepauk',
      slug: 'csk-secures-rising-tamil-nadu-all-rounder-record-bid-chepauk',
      summary: 'Chennai Super Kings bolstered their core with explosive local talent from Coimbatore after a high-voltage bidding war against Mumbai Indians.',
      content: `In what turned out to be one of the most electric bidding sessions for Tamil Nadu cricket talent, Chennai Super Kings secured Coimbatore-born pace-bowling all-rounder S. Kavin for a landmark sum at the mini-auction held ahead of IPL 2026.

Kavin, who clocked over 142 km/h in the recent Tamil Nadu Premier League (TNPL) while maintaining a batting strike rate of 168.4 in the death overs, caught the eye of CSK scouts during selection trials conducted across Chennai academies.

"We have monitored Kavin's growth through the TNCA first division league and our talent development programs," said CSK Head Coach. "His ability to hit hard lengths in the powerplay and clear boundaries at Chepauk makes him an invaluable asset for our campaign."

Local fans gathered outside the MA Chidambaram Stadium to celebrate the signing, marking another proud chapter in Tamil Nadu grassroots cricket feeding into the highest tier of international franchise cricket.`,
      sport: 'Cricket',
      category: 'BREAKING',
      imageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      authorName: 'R. Senthil Nathan',
      authorRole: 'Chief Cricket Editor, Sports Ghuru',
      readTimeMinutes: 4,
      isBreaking: true,
      isTrending: true,
      viewsCount: 14820,
      tags: ['CSK', 'IPL 2026', 'TNPL', 'Chepauk', 'Cricket News'],
    },
    {
      title: 'Pro Kabaddi 2026: Tamil Thalaivas Clinch Thrilling 38-36 Victory Against Puneri Paltan in Chennai Leg',
      slug: 'tamil-thalaivas-thrilling-victory-puneri-paltan-chennai',
      summary: 'A heart-stopping buzzer raid by Narender Kandola ignited the packed SDAT Nehru Indoor Stadium as Thalaivas pulled off an unforgettable comeback.',
      content: `The roof almost blew off the SDAT Nehru Indoor Stadium on Monday night as Tamil Thalaivas edged past reigning finalists Puneri Paltan 38-36 in one of the most intense Pro Kabaddi clashes seen this season.

Trailing by 5 points with less than 4 minutes on the clock, Thalaivas staged a heroic defensive masterclass. Corner defender Sagar Rathi produced a pivotal Super Tackle, pinning down the opposition raider to tilt momentum decisively.

With the scores tied at 36-36 and 18 seconds remaining on the clock, star raider Narender Kandola went in for the do-or-die buzzer raid. Evading a vicious ankle block at the right corner, he crossed the midline to seal two golden points, sending thousands of Chennai kabaddi loyalists into euphoric celebrations.

"This win is dedicated to the Chennai crowd," captain Sagar said post-match. "Their thunderous energy pushed us through the final minutes."`,
      sport: 'Kabaddi',
      category: 'MATCH_REPORT',
      imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80',
      authorName: 'M. Anand Kumar',
      authorRole: 'Senior Sports Analyst',
      readTimeMinutes: 3,
      isBreaking: true,
      isTrending: true,
      viewsCount: 9230,
      tags: ['Pro Kabaddi', 'Tamil Thalaivas', 'Kabaddi', 'Chennai Sports'],
    },
    {
      title: 'Chennai Grandmaster Chess 2026: 18-Year-Old Prodigy Defeats World No. 4 in 41 Moves',
      slug: 'chennai-grandmaster-chess-2026-prodigy-defeats-world-no-4',
      summary: 'Demonstrating sublime positional mastery with the Sicilian Defense, Chennai prodigy marks a historic milestone at the international invitational.',
      content: `Chennai cemented its standing as the Chess Capital of the world once again as 18-year-old Grandmaster from Anna Nagar pulled off a sensational victory over the World No. 4 in Round 6 of the Chennai Masters International Tournament.

Playing with the black pieces against the King's Indian Attack, the teenager sacrificed a central knight on move 23 to open up an unstoppable king-side pawn storm. The international commentator hailed the tactical combination as "reminiscent of Anand in his prime."

With this victory, the young grandmaster crosses the elusive 2720 FIDE live rating mark, virtually securing an invitation to the Candidates tournament next spring.

Tamil Nadu Sports Minister and chess enthusiasts felicitated the champion, noting the importance of local Chennai chess academies that nurture prodigies from age 5.`,
      sport: 'Chess',
      category: 'EXCLUSIVE',
      imageUrl: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Kavitha Raman',
      authorRole: 'Chess & Strategy Correspondent',
      readTimeMinutes: 5,
      isBreaking: false,
      isTrending: true,
      viewsCount: 11450,
      tags: ['Chess', 'FIDE', 'Chennai Masters', 'Grandmaster'],
    },
    {
      title: 'Tamil Nadu State Athletics Meet: Tirunelveli Sprinter Shatters 100m State Record at Nehru Stadium',
      slug: 'tamil-nadu-state-athletics-100m-record-shattered-chennai',
      summary: 'Blistering speed of 10.21 seconds sets a new championship record, qualifying for the upcoming Asian Athletics Championships.',
      content: `The opening day of the 98th Tamil Nadu State Senior Athletics Championships witnessed history at the Jawaharlal Nehru Stadium in Chennai as 21-year-old sprinter from Tirunelveli clocked an astonishing 10.21 seconds in the Men's 100m final.

Exploding off the blocks with a reaction time of 0.138s, he led from the 30-meter mark and powered through a gentle tailwind of +1.2 m/s to shatter the previous 14-year-old state record by 0.08 seconds.

"All credit goes to my coach and the synthetic track training we did in Chennai over the winter," said the jubilant sprinter, clutching the gold medal. The performance secures his spot on the Indian national squad for the Asian Athletics Championship trials.`,
      sport: 'Athletics',
      category: 'TOP_STORY',
      imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Sanjay Natarajan',
      authorRole: 'Track & Field Correspondent',
      readTimeMinutes: 3,
      isBreaking: false,
      isTrending: false,
      viewsCount: 6540,
      tags: ['Athletics', '100m Record', 'Nehru Stadium', 'Tamil Nadu Sports'],
    },
    {
      title: 'Chennaiyin FC Stun League Leaders With 94th-Minute Dramatic Header at Marina Arena',
      slug: 'chennaiyin-fc-stun-league-leaders-94th-minute-header',
      summary: 'Marina Machans stay alive in the ISL playoffs chase following a heroic stoppage-time corner finish in front of 22,000 cheering fans.',
      content: `Chennaiyin FC produced one of their trademark stirring comebacks at the Marina Arena, overturning a one-goal deficit to defeat the league leaders 2-1 in a nail-biting Indian Super League encounter.

After conceding early in the first half, the Machans regrouped under head coach tactical changes, shifting to an aggressive 3-4-3 formation that pressured the opposition defense into repeated turnovers.

The equalizer came in the 72nd minute courtesy of a rifled half-volley from 25 yards out. But the pinnacle moment arrived in the 4th minute of stoppage time when a pinpoint corner found the towering header of Chennai's vice-captain, sparking jubilant scenes among the B-Stand Blues faithful.`,
      sport: 'Football',
      category: 'MATCH_REPORT',
      imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      authorName: 'V. Sundaram',
      authorRole: 'Senior Football Writer',
      readTimeMinutes: 4,
      isBreaking: false,
      isTrending: true,
      viewsCount: 13200,
      tags: ['Chennaiyin FC', 'ISL', 'Indian Football', 'Marina Arena'],
    },
    {
      title: 'Indian Open Badminton 2026: Sensational Comeback Win for Chennai Shuttler in Quarterfinals',
      slug: 'indian-open-badminton-2026-sensational-comeback-chennai-shuttler',
      summary: 'Displaying relentless grit and deceptive net play, Velachery-trained shuttler books semifinal berth in three thrilling games.',
      content: `In a match lasting 78 grueling minutes, Chennai's 20-year-old rising badminton star produced the upset of the tournament, overcoming the third-seeded Indonesian rival 18-21, 21-17, 22-20 to enter the semifinals of the Indian Open BWF World Tour event.

Training out of Smash Point Arena in Velachery, the shuttler utilized deceptive slice drops and court coverage to wear down the hard-hitting Indonesian opponent in a tense third game that featured four match points saved.

"The stamina drills and footwork training I underwent this year made all the difference in the final rallies," she remarked after collapsing to the floor in emotion following the final match-winning cross-court smash.`,
      sport: 'Badminton',
      category: 'TOP_STORY',
      imageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Priya Narayanan',
      authorRole: 'Badminton Correspondent',
      readTimeMinutes: 3,
      isBreaking: false,
      isTrending: false,
      viewsCount: 7890,
      tags: ['Badminton', 'BWF', 'Indian Open', 'Chennai Shuttlers'],
    },
    {
      title: 'Grassroots Revolution: Sports Ghuru Launches Free Academy Trial Scheme Across 15 Chennai Zones',
      slug: 'sports-ghuru-launches-free-academy-trial-scheme-chennai',
      summary: 'Parents can now discover certified NIS coaches, inspect turf infrastructure, and attend zero-cost practice sessions before committing.',
      content: `In a landmark move aimed at boosting grassroots sports participation across Tamil Nadu, digital platform Sports Ghuru announced the unified rollout of its Free Trial Session initiative covering cricket, football, badminton, tennis, swimming, and kabaddi academies across Chennai.

Starting this week, parents in Anna Nagar, Velachery, Adyar, Mogappair, T. Nagar, and Tambaram can browse verified sports centers, review coaching certifications, and book free introductory trial batches without upfront registration fees.

Over 15 verified Chennai sports academies and 20 certified coaches have partnered with the platform to offer structured coaching evaluations, physical agility assessments, and child-safe training environments for youth athletes aged 5 to 18.`,
      sport: 'General',
      category: 'EXCLUSIVE',
      imageUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Sports Ghuru Editorial Desk',
      authorRole: 'Special Feature',
      readTimeMinutes: 3,
      isBreaking: true,
      isTrending: true,
      viewsCount: 18900,
      tags: ['Grassroots Sports', 'Academy Trials', 'Chennai Sports', 'Sports Ghuru'],
    },
    // Dedicated Women & Girls in Sports News Desk
    {
      title: 'WPL 2026: RCB Women Edge Mumbai Indians in Last-Over Chepauk Epic in Front of 34,000 Fans',
      slug: 'wpl-2026-rcb-women-edge-mumbai-indians-chepauk-epic',
      summary: 'Ellyse Perry and Smriti Mandhana orchestrate a thrilling 175-run chase as Chepauk witnesses unprecedented support for Women’s cricket.',
      content: `A deafening roar engulfed the MA Chidambaram Stadium as Royal Challengers Bangalore Women clinched a breathtaking 4-wicket victory over arch-rivals Mumbai Indians Women with two balls to spare in a record-breaking WPL clash in Chennai.

Chasing 172 set by Harmanpreet Kaur’s blistering 68, RCB skipper Smriti Mandhana laid a thunderous foundation with a 38-ball 62, peppered with elegant off-side drives that had Chennai spectators on their feet.

When the required run rate touched 11.5 in the death overs, Australian superstar Ellyse Perry held her nerve, smashing back-to-back boundaries off the 19th over before nudging the winning runs past mid-wicket.

"The electric energy at Chepauk for women's cricket was simply unforgettable tonight," Perry stated in the post-match presentation. "Tamil Nadu's passion for the sport is setting a golden benchmark across India."`,
      sport: 'Cricket',
      category: 'BREAKING',
      imageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Kavitha Raman',
      authorRole: 'Senior Women in Sports Correspondent',
      readTimeMinutes: 4,
      isBreaking: true,
      isTrending: true,
      viewsCount: 22400,
      tags: ['WPL 2026', 'Women Cricket', 'RCBW', 'Chepauk', 'Smriti Mandhana'],
    },
    {
      title: 'Candidates 2026: Chennai Grandmaster R. Vaishali Triumphs in Round 11 to Lead World Championship Race',
      slug: 'candidates-2026-chennai-grandmaster-vaishali-triumphs-round-11',
      summary: 'Displaying icy precision in a complex Sicilian endgame, 24-year-old Tamil Nadu star moves within touching distance of the Women’s World Chess Crown.',
      content: `Tamil Nadu’s Grandmaster R. Vaishali took an authoritative stride towards world chess history on Wednesday evening, dismantling the Chinese No. 2 with a masterclass in rook-and-pawn endgame technique at the FIDE Candidates Tournament.

Starting with precise opening preparation from her Chennai base, Vaishali capitalized on a subtle knight maneuver on move 34, converting a minimal positional plus into an inescapable mating net.

Her younger brother GM R. Praggnanandhaa and mentor GM Viswanathan Anand cheered from the analysis room. "Vaishali’s resilience and composure under championship pressure is extraordinary," Anand commented.

With only three rounds remaining, Vaishali holds sole possession of the tournament lead, bringing Chennai to the brink of celebrating its first-ever Women’s World Chess Challenger.`,
      sport: 'Chess',
      category: 'TOP_STORY',
      imageUrl: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      authorName: 'S. Ramanathan',
      authorRole: 'Grandmaster Chess Bureau',
      readTimeMinutes: 4,
      isBreaking: false,
      isTrending: true,
      viewsCount: 16750,
      tags: ['Vaishali', 'Women Chess', 'Candidates 2026', 'Chennai Prodigy', 'FIDE'],
    },
    {
      title: 'Silambam Sensation: 14-Year-Old Chennai Schoolgirl Sets World Record with 3-Hour Continuous Bamboo Staff Display',
      slug: 'silambam-sensation-chennai-schoolgirl-sets-world-record-staff-display',
      summary: 'Over 2,000 spectators at Marina Beach witness non-stop Por-Silambam routines, inspiring hundreds of young girls into martial arts.',
      content: `In an awe-inspiring celebration of Tamil heritage and female martial prowess, 14-year-old S. Dhanushree from Anna Nagar entered the record books on Sunday morning after performing continuous Silambam staff rotation and acrobatic defense maneuvers for 3 hours, 12 minutes without interruption.

Beginning at dawn on the Marina sands under the guidance of Master Meenakshi Sundaram, Dhanushree demonstrated classic Silambam styles including Alankara Silambam, Por-Silambam, and twin-stick rotating defense.

"I started training at age 7 for fitness and self-defense," Dhanushree said amidst emotional applause from her parents and teachers. "Silambam gives girls supreme confidence, posture, and fearlessness."

The Tamil Nadu Traditional Sports Authority awarded her a youth excellence purse of ₹2,00,000 and announced subsidized Silambam kits for 500 girl students across Chennai government schools.`,
      sport: 'Silambam',
      category: 'EXCLUSIVE',
      imageUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1200&q=80',
      authorName: 'M. Anand Kumar',
      authorRole: 'Grassroots & Heritage Sports Desk',
      readTimeMinutes: 3,
      isBreaking: true,
      isTrending: true,
      viewsCount: 19800,
      tags: ['Silambam', 'Girls In Sports', 'Tamil Nadu Culture', 'Martial Arts', 'Record'],
    },
    {
      title: 'Senior National Basketball: Tamil Nadu Women Clinch Historic Gold Medal with 78-74 Thriller Over Railways',
      slug: 'senior-national-basketball-tamil-nadu-women-clinch-gold-railways',
      summary: 'Led by stellar perimeter shooting and stifling full-court press, Tamil Nadu women reclaim the national basketball summit after a five-year hiatus.',
      content: `The Tamil Nadu Senior Women’s Basketball team scripted history at the Jawaharlal Nehru Indoor Stadium, knocking off the formidable Indian Railways 78-74 in an adrenaline-pumping championship final.

Trailing by 8 points entering the fourth quarter, Tamil Nadu unleashed a relentless full-court trap orchestrated by international point guard S. Nishanthi. Back-to-back clutch three-pointers in the final two minutes brought the 4,000-strong Chennai crowd to a crescendo.

"This gold medal belongs to every young girl playing basketball on municipal school grounds in Coimbatore, Chennai, and Madurai," an emotional head coach stated while hoisting the trophy.`,
      sport: 'Basketball',
      category: 'TOP_STORY',
      imageUrl: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Priya Narayanan',
      authorRole: 'Senior Sports Analyst',
      readTimeMinutes: 3,
      isBreaking: false,
      isTrending: true,
      viewsCount: 11200,
      tags: ['Basketball', 'Tamil Nadu Women', 'Senior Nationals', 'Champions'],
    },
    {
      title: 'Khelo India Youth Games: Tamil Nadu Girls Sweep Medals in Boxing and 4x100m Track Relay',
      slug: 'khelo-india-youth-games-tamil-nadu-girls-sweep-boxing-relay-medals',
      summary: 'Gold in 52kg Boxing and championship record in the sprint relay elevate Tamil Nadu into the top three of the national medals tally.',
      content: `Tamil Nadu’s teenage girl athletes stole the spotlight on Day 5 of the Khelo India Youth Games, delivering a double gold punch in boxing and track & field.

In the 52kg youth boxing final, 16-year-old R. Kanmani from North Chennai delivered a boxing clinic, out-punching her rival with crisp left hooks and evasive footwork to earn a unanimous 5-0 decision.

Barely an hour later, the Tamil Nadu U-18 Girls 4x100m relay quartet scorched the synthetic track in 46.12 seconds, breaking the Khelo India meet record and securing automatic national camp berths.`,
      sport: 'Boxing',
      category: 'MATCH_REPORT',
      imageUrl: 'https://images.unsplash.com/photo-1549476464-37392f717541?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Sanjay Natarajan',
      authorRole: 'Olympic Sports Desk',
      readTimeMinutes: 3,
      isBreaking: false,
      isTrending: false,
      viewsCount: 8400,
      tags: ['Boxing', 'Athletics', 'Khelo India', 'Girls In Sports'],
    },
    {
      title: 'Indian Women’s League (IWL) 2026: Tamil Nadu’s Sethu FC Blasts Past Gokulam Kerala 3-1 at Marina Arena',
      slug: 'iwl-2026-sethu-fc-blasts-past-gokulam-kerala-marina-arena',
      summary: 'Furious pressing and two brilliant goals from teenage sensation K. Priya keep Tamil Nadu’s flag flying high in women’s professional football.',
      content: `Madurai-headquartered and Chennai-based Sethu FC showcased their title credentials in the Indian Women’s League with a commanding 3-1 victory over reigning champions Gokulam Kerala FC at the Marina Football Arena.

Roared on by passionate local supporters, Sethu FC took the lead in the 14th minute before doubling it with a curling 25-yard free-kick. The victory cements their top spot in Group A as they head into the knockout rounds.`,
      sport: 'Football',
      category: 'MATCH_REPORT',
      imageUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
      authorName: 'V. Sundaram',
      authorRole: 'Senior Football Writer',
      readTimeMinutes: 3,
      isBreaking: false,
      isTrending: true,
      viewsCount: 13900,
      tags: ['IWL', 'Sethu FC', 'Women Football', 'Marina Arena'],
    },
    {
      title: 'Empowerment Drive: Sports Ghuru & SDAT Unveil 100% Free Sports Scholarships for 1,000 Schoolgirls',
      slug: 'sports-ghuru-sdat-free-sports-scholarships-schoolgirls',
      summary: 'Full coverage for badminton, cricket, silambam, boxing, and swimming coaching batches, professional kits, and tournament travel fees.',
      content: `In a landmark collaborative initiative aimed at breaking gender barriers in grassroots athletics, Sports Ghuru in partnership with the Sports Development Authority of Tamil Nadu (SDAT) announced the ‘Veera Magal’ Sports Scholarship.

The initiative will sponsor 1,000 schoolgirls from government and aided schools across Tamil Nadu with 100% free enrollment at certified academies, high-performance coaching kits, nutritional milk supplements, and entry fees for district ranking tournaments.

"When you empower a girl in sports, you build an invincible generation of leaders," stated the initiative's chief patron. Applications are now live on the Sports Ghuru portal.`,
      sport: 'General',
      category: 'EXCLUSIVE',
      imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80',
      authorName: 'Sports Ghuru Editorial Desk',
      authorRole: 'Community Special',
      readTimeMinutes: 3,
      isBreaking: true,
      isTrending: true,
      viewsCount: 25100,
      tags: ['Girls In Sports', 'Veera Magal', 'Scholarship', 'Grassroots Sports'],
    },
  ];

  for (const art of newsArticles) {
    await prisma.newsArticle.create({
      data: {
        title: art.title,
        slug: art.slug,
        summary: art.summary,
        content: art.content,
        sport: art.sport,
        category: art.category,
        imageUrl: art.imageUrl,
        authorName: art.authorName,
        authorRole: art.authorRole,
        readTimeMinutes: art.readTimeMinutes,
        isBreaking: art.isBreaking,
        isTrending: art.isTrending,
        viewsCount: art.viewsCount,
        tagsJson: JSON.stringify(art.tags),
      },
    });
  }

  // 11. Create Real-Time Dynamic Live Match Scorecards
  console.log('⚡ Creating live sports scores & scorecards...');
  const liveMatches = [
    {
      sport: 'Cricket',
      tournamentName: 'IPL 2026 - Match 28',
      team1Name: 'Chennai Super Kings',
      team1Score: '186/4 (18.4 ov)',
      team1Logo: 'CSK',
      team2Name: 'Mumbai Indians',
      team2Score: '182/7 (20.0 ov)',
      team2Logo: 'MI',
      status: 'LIVE',
      statusDetail: 'CSK need 4 runs from 8 balls. Ruturaj 82* (48), Shivam Dube 38* (18)',
      venue: 'MA Chidambaram Stadium, Chepauk',
      city: 'Chennai',
      matchTime: 'Today, 07:30 PM',
      summaryNotes: 'Target: 183. Current Run Rate: 9.96. Required Run Rate: 3.00',
    },
    {
      sport: 'Football',
      tournamentName: 'Indian Super League 2026',
      team1Name: 'Chennaiyin FC',
      team1Score: '2',
      team1Logo: 'CFC',
      team2Name: 'Bengaluru FC',
      team2Score: '1',
      team2Logo: 'BFC',
      status: 'LIVE',
      statusDetail: '89th Min: Corner to Chennaiyin FC. Goalscorers: Murray 24\', Edwards 72\' | Chhetri 41\'',
      venue: 'Jawaharlal Nehru Marina Arena',
      city: 'Chennai',
      matchTime: 'Today, 07:30 PM',
      summaryNotes: 'High-voltage Southern Derby clash with playoff spot at stake.',
    },
    {
      sport: 'Kabaddi',
      tournamentName: 'Pro Kabaddi League - Season 12',
      team1Name: 'Tamil Thalaivas',
      team1Score: '34',
      team1Logo: 'THAL',
      team2Name: 'Dabang Delhi KC',
      team2Score: '31',
      team2Logo: 'DEL',
      status: 'LIVE',
      statusDetail: '2nd Half - 36th Min: Super Tackle opportunity for Tamil Thalaivas!',
      venue: 'SDAT Nehru Indoor Stadium',
      city: 'Chennai',
      matchTime: 'Today, 08:30 PM',
      summaryNotes: 'Narender Kandola leading raid points (11). Sagar with 4 tackle points.',
    },
    {
      sport: 'Badminton',
      tournamentName: 'India Open BWF Super 750',
      team1Name: 'H.S. Prannoy (IND)',
      team1Score: '19 (Game 3)',
      team1Logo: 'IND',
      team2Name: 'Shi Yuqi (CHN)',
      team2Score: '18 (Game 3)',
      team2Logo: 'CHN',
      status: 'LIVE',
      statusDetail: 'Deciding 3rd Game: 18-21, 21-17, 19-18. Thrilling 42-shot rally!',
      venue: 'KD Jadhav Indoor Arena',
      city: 'New Delhi',
      matchTime: 'Today, 05:45 PM',
      summaryNotes: 'Quarterfinals men singles showdown.',
    },
    {
      sport: 'Cricket',
      tournamentName: 'Ranji Trophy 2026 - Elite Group B',
      team1Name: 'Tamil Nadu',
      team1Score: '348 & 182/3',
      team1Logo: 'TN',
      team2Name: 'Karnataka',
      team2Score: '294 all out',
      team2Logo: 'KAR',
      status: 'COMPLETED',
      statusDetail: 'Match Drawn - Tamil Nadu took 1st innings lead (3 points)',
      venue: 'MAC Turf, Chepauk',
      city: 'Chennai',
      matchTime: 'Day 4 Stumps',
      summaryNotes: 'Sai Sudharsan 142 in 1st innings, Sai Kishore 5/72.',
    },
    // Dedicated Women & Girls Live Match Scorecards
    {
      sport: 'Cricket',
      tournamentName: 'Women’s Premier League (WPL 2026)',
      team1Name: 'RCB Women',
      team1Score: '174/4 (18.4 ov)',
      team1Logo: 'RCBW',
      team2Name: 'Mumbai Indians Women',
      team2Score: '171/6 (20.0 ov)',
      team2Logo: 'MIW',
      status: 'LIVE',
      statusDetail: 'RCBW need 3 runs from 8 balls! Perry 54* (32), Richa Ghosh 22* (11)',
      venue: 'MA Chidambaram Stadium, Chepauk',
      city: 'Chennai',
      matchTime: 'Today, 07:30 PM',
      summaryNotes: 'Record attendance of 34,200 at Chepauk for WPL Southern derby.',
    },
    {
      sport: 'Football',
      tournamentName: 'Indian Women’s League (IWL 2026)',
      team1Name: 'Sethu FC (Tamil Nadu)',
      team1Score: '2',
      team1Logo: 'SFC',
      team2Name: 'Gokulam Kerala FC',
      team2Score: '1',
      team2Logo: 'GKFC',
      status: 'LIVE',
      statusDetail: '78th Min: Sethu FC pressing high! Goal: K. Priya 34\', Malavika 62\' | Dangmei 45\'',
      venue: 'Jawaharlal Nehru Marina Arena',
      city: 'Chennai',
      matchTime: 'Today, 04:30 PM',
      summaryNotes: 'High stakes IWL clash with top spot of Group A at stake.',
    },
    {
      sport: 'Kabaddi',
      tournamentName: 'Senior Women’s National Kabaddi Championship',
      team1Name: 'Tamil Nadu Women',
      team1Score: '28',
      team1Logo: 'TN-W',
      team2Name: 'Haryana Women',
      team2Score: '26',
      team2Logo: 'HAR-W',
      status: 'LIVE',
      statusDetail: '2nd Half - 32nd Min: Super Raid by Kavitha! 3 raid points clinched.',
      venue: 'SDAT Nehru Indoor Stadium',
      city: 'Chennai',
      matchTime: 'Today, 06:15 PM',
      summaryNotes: 'Semifinal encounter; winner qualifies for Senior National Final.',
    },
    {
      sport: 'Badminton',
      tournamentName: 'BWF Super 750 Women’s Singles',
      team1Name: 'P.V. Sindhu (IND)',
      team1Score: '18 (Game 3)',
      team1Logo: 'IND',
      team2Name: 'An Se-young (KOR)',
      team2Score: '17 (Game 3)',
      team2Logo: 'KOR',
      status: 'LIVE',
      statusDetail: 'Deciding 3rd Game: 21-19, 16-21, 18-17. Epic 52-shot cross-court rally!',
      venue: 'KD Jadhav Indoor Arena',
      city: 'New Delhi',
      matchTime: 'Today, 06:45 PM',
      summaryNotes: 'World Tour Women’s singles semifinal thriller.',
    },
    {
      sport: 'Silambam',
      tournamentName: 'Tamil Nadu State Silambam Youth Championship',
      team1Name: 'Chennai Veera Girls',
      team1Score: '26 pts',
      team1Logo: 'CHN',
      team2Name: 'Madurai Warrior Wings',
      team2Score: '23 pts',
      team2Logo: 'MDU',
      status: 'LIVE',
      statusDetail: 'Round 3 (Por-Silambam): Lightning staff touches and synchronized defense',
      venue: 'Anna Nagar Indoor Sports Complex',
      city: 'Chennai',
      matchTime: 'Today, 05:00 PM',
      summaryNotes: 'Girls Under-17 State Championship final clash.',
    },
    {
      sport: 'Hockey',
      tournamentName: 'National Senior Women’s Hockey League',
      team1Name: 'Tamil Nadu XI (Women)',
      team1Score: '2',
      team1Logo: 'TN-H',
      team2Name: 'Odisha XI (Women)',
      team2Score: '1',
      team2Logo: 'ODI-H',
      status: 'LIVE',
      statusDetail: '4th Quarter - 54th Min: Penalty Corner converted with blistering drag-flick!',
      venue: 'Mayor Radhakrishnan Hockey Stadium',
      city: 'Chennai',
      matchTime: 'Today, 04:00 PM',
      summaryNotes: 'Tamil Nadu women aiming for their first national league podium.',
    },
  ];

  for (const m of liveMatches) {
    await prisma.liveMatch.create({
      data: m,
    });
  }

  // 12. Create Sports Events & Competitions Details
  console.log('🏅 Creating sports events & competition calendars...');
  const sportsEvents = [
    {
      title: 'Chennai International City Marathon 2026',
      slug: 'chennai-international-marathon-2026',
      sport: 'Athletics',
      eventType: 'MARATHON',
      venue: 'Besant Nagar Promenade to Marina Lighthouse',
      city: 'Chennai',
      startDate: '2026-11-29',
      endDate: '2026-11-29',
      organizer: 'Chennai Runners & Tamil Nadu Athletics Association',
      entryFeeInr: 800,
      prizePoolInr: 2500000,
      eligibility: 'Open to all runners (Full 42k, Half 21k, 10k & 5k Fun Run)',
      imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
      description: 'The premier scenic coastal marathon in South India featuring over 25,000 national and international runners with timing chips, hydration hubs, and official medals.',
      status: 'UPCOMING',
    },
    // Dedicated Women & Girls Competitions & Selection Trials
    {
      title: 'TNCA Under-15 & Under-19 Girls Cricket State Selection Trials',
      slug: 'tnca-girls-cricket-state-selection-trials-2026',
      sport: 'Cricket',
      eventType: 'SELECTION_TRIALS',
      venue: 'Chepauk MAC B-Grounds & Indoor Nets',
      city: 'Chennai',
      startDate: '2026-12-05',
      endDate: '2026-12-07',
      organizer: 'Tamil Nadu Cricket Association (TNCA)',
      entryFeeInr: 0,
      prizePoolInr: 0,
      eligibility: 'Free Entry for all registered Tamil Nadu Girls (Under-15 & Under-19)',
      imageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      description: 'Zero-cost official state selection trials conducted by BCCI/TNCA women selectors. Top 30 selected athletes receive full state camp sponsorships, equipment kits, and boarding.',
      status: 'UPCOMING',
    },
    {
      title: 'Chennai Pink Run & Women’s Midnight Marathon 2026',
      slug: 'chennai-pink-run-womens-midnight-marathon-2026',
      sport: 'Athletics',
      eventType: 'MARATHON',
      venue: 'Elliot’s Beach Promenade, Besant Nagar',
      city: 'Chennai',
      startDate: '2026-12-12',
      endDate: '2026-12-12',
      organizer: 'Women in Sports Federation & Chennai Police',
      entryFeeInr: 400,
      prizePoolInr: 1500000,
      eligibility: 'Exclusively for Women & Girls (21k Half Marathon, 10k Challenge & 5k Walk)',
      imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1200&q=80',
      description: 'Largest night-run celebration for female runners and schoolgirls with illuminated coastal routes, women pacer squads, and all-female safety marshals.',
      status: 'UPCOMING',
    },
    {
      title: 'Tamil Nadu State Open Junior Girls Badminton & Silambam Meet',
      slug: 'tamil-nadu-junior-girls-badminton-silambam-meet-2026',
      sport: 'Silambam',
      eventType: 'CHAMPIONSHIP',
      venue: 'SDAT Nehru Indoor Stadium, Periamet',
      city: 'Chennai',
      startDate: '2026-12-16',
      endDate: '2026-12-18',
      organizer: 'SDAT & Veera Mangai Sports Trust',
      entryFeeInr: 250,
      prizePoolInr: 750000,
      eligibility: 'Girls Under-13, Under-15, and Under-18 (Individual & Team)',
      imageUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1200&q=80',
      description: 'State championship dual-meet celebrating traditional Silambam stick mastery and speed badminton with rolling trophies and educational scholarship awards.',
      status: 'UPCOMING',
    },
    {
      title: 'Khelo India State Open Boxing & Martial Arts Trials for Girls',
      slug: 'khelo-india-state-open-boxing-trials-girls-2026',
      sport: 'Boxing',
      eventType: 'SELECTION_TRIALS',
      venue: 'Jawaharlal Nehru Stadium Boxing Hall',
      city: 'Chennai',
      startDate: '2026-12-22',
      endDate: '2026-12-24',
      organizer: 'Sports Authority of India (SAI) & SDAT',
      entryFeeInr: 0,
      prizePoolInr: 0,
      eligibility: 'Free Entry: Junior & Youth Girls (Weight categories: 48kg to 75kg)',
      imageUrl: 'https://images.unsplash.com/photo-1549476464-37392f717541?auto=format&fit=crop&w=1200&q=80',
      description: 'Open scouting trials under national boxing coaches. Selected young pugilists will be inducted into the SAI National Center of Excellence with free schooling and training.',
      status: 'UPCOMING',
    },
    {
      title: 'Tamil Nadu Senior Women’s Hockey State Championship',
      slug: 'tamil-nadu-senior-womens-hockey-state-championship-2026',
      sport: 'Hockey',
      eventType: 'CHAMPIONSHIP',
      venue: 'Mayor Radhakrishnan Hockey Stadium, Egmore',
      city: 'Chennai',
      startDate: '2026-12-26',
      endDate: '2026-12-30',
      organizer: 'Hockey Unit of Tamil Nadu',
      entryFeeInr: 0,
      prizePoolInr: 600000,
      eligibility: 'Affiliated District Women Hockey Teams',
      imageUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
      description: 'Annual flagship state tournament on blue synthetic turf to select the Tamil Nadu squad for the upcoming Senior Women National Hockey Championship.',
      status: 'UPCOMING',
    },
    {
      title: 'TNCA 1st Division Senior Cricket League 2026-27',
      slug: 'tnca-1st-division-cricket-league-2026',
      sport: 'Cricket',
      eventType: 'LEAGUE',
      venue: 'Chepauk, Guru Nanak College, MRF Pace Foundation',
      city: 'Chennai',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      organizer: 'Tamil Nadu Cricket Association',
      entryFeeInr: 0,
      prizePoolInr: 1500000,
      eligibility: 'Affiliated TNCA First Division Senior Clubs',
      imageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      description: 'The golden cradle of Tamil Nadu cricket where Ranji, IPL, and Indian national team players compete over 2-day red ball encounters.',
      status: 'UPCOMING',
    },
    {
      title: 'Tamil Nadu State Open Junior Badminton Championship',
      slug: 'tamil-nadu-state-open-junior-badminton-championship-2026',
      sport: 'Badminton',
      eventType: 'CHAMPIONSHIP',
      venue: 'Smash Point Badminton Arena, Velachery',
      city: 'Chennai',
      startDate: '2026-12-08',
      endDate: '2026-12-11',
      organizer: 'Tamil Nadu Badminton Association (TNBA)',
      entryFeeInr: 600,
      prizePoolInr: 500000,
      eligibility: 'Under-13, Under-15, and Under-17 Boys & Girls Singles/Doubles',
      imageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      description: 'Official state ranking tournament for junior national selection points with Yonex shuttlecocks provided on 8 Olympic-grade wooden synthetic courts.',
      status: 'UPCOMING',
    },
    {
      title: 'Tamil Nadu State Youth Football Selection Trials',
      slug: 'tamil-nadu-youth-football-selection-trials-2026',
      sport: 'Football',
      eventType: 'SELECTION_TRIALS',
      venue: 'Marina Football Grounds, Besant Nagar',
      city: 'Chennai',
      startDate: '2026-12-14',
      endDate: '2026-12-16',
      organizer: 'Chennai Football Association & Sports Ghuru',
      entryFeeInr: 0,
      prizePoolInr: 0,
      eligibility: 'Boys born between Jan 1, 2010 and Dec 31, 2012 (U-15)',
      imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      description: 'Open state trials to select the 22-man Tamil Nadu squad for the upcoming Junior National Football Championship (B.C. Roy Trophy).',
      status: 'UPCOMING',
    },
    {
      title: 'South Zone Inter-University Basketball Tournament',
      slug: 'south-zone-inter-university-basketball-2026',
      sport: 'Basketball',
      eventType: 'CHAMPIONSHIP',
      venue: 'Loyola College Indoor Stadium, Nungambakkam',
      city: 'Chennai',
      startDate: '2026-12-20',
      endDate: '2026-12-24',
      organizer: 'Association of Indian Universities (AIU)',
      entryFeeInr: 0,
      prizePoolInr: 300000,
      eligibility: 'Recognized collegiate university teams across South India',
      imageUrl: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
      description: 'Top collegiate hoopers battling for the South Zone university title on FIBA approved hardwood courts.',
      status: 'UPCOMING',
    },
  ];

  for (const ev of sportsEvents) {
    await prisma.sportsEvent.create({
      data: ev,
    });
  }

  // 13. Seed Multi-Sport Athlete Profiles, Teams & Match Scoring Data
  console.log('🏅 Creating athlete profiles, teams, and multi-sport scored matches...');
  await prisma.matchEvent.deleteMany();
  await prisma.scoringMatch.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.athleteSportProfile.deleteMany();
  await prisma.athleteProfile.deleteMany();

  const athleteUser = await prisma.user.create({
    data: {
      email: 'athlete@sportsghuru.in',
      fullName: 'S. Kavin Kumar',
      phone: '9840778899',
      passwordHash,
      role: 'ATHLETE',
      status: 'ACTIVE',
    },
  });

  const scorerUser = await prisma.user.create({
    data: {
      email: 'scorer@sportsghuru.in',
      fullName: 'Arvindhan Scorer',
      phone: '9840778800',
      passwordHash,
      role: 'SCORER',
      status: 'ACTIVE',
    },
  });

  const athletesSeed = [
    {
      userId: athleteUser.id,
      shareSlug: 's-kavin-kumar-cricket',
      displayName: 'S. Kavin Kumar',
      ageCategory: 'Senior / U-23',
      gender: 'Male',
      city: 'Chennai',
      locality: 'Anna Nagar',
      bio: 'TNCA 1st Division Pace All-Rounder. Passionate about high-strike-rate death batting and 138+ kmph outswingers.',
      isMinor: false,
      isPublic: true,
      isVerified: true,
      coachName: 'R. Ashwin Kumar',
      photoUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=400&q=80',
      sports: [
        {
          sport: 'Cricket',
          playingRole: 'Pace All-Rounder',
          battingStyle: 'Right-Hand Bat',
          bowlingStyle: 'Right-Arm Fast Medium',
          experienceYears: 7,
          achievements: ['TNCA 1st Division Player of the Match (3x)', 'Coimbatore District U-23 Captain'],
          stats: {
            matches: 45,
            runs: 1250,
            balls: 972,
            average: 31.25,
            strikeRate: 128.5,
            wickets: 38,
            economy: 6.8,
            highestScore: 92,
            fifties: 8,
            hundreds: 0,
            monthlyTrend: [
              { month: 'Jul', runs: 145, wickets: 5 },
              { month: 'Aug', runs: 210, wickets: 7 },
              { month: 'Sep', runs: 185, wickets: 6 },
              { month: 'Oct', runs: 290, wickets: 9 },
              { month: 'Nov', runs: 420, wickets: 11 },
            ],
          },
        },
        {
          sport: 'Badminton',
          playingRole: 'Singles & Doubles',
          playingHand: 'Right-Handed',
          experienceYears: 3,
          achievements: ['Anna Nagar Club Semifinalist'],
          stats: { matches: 18, wins: 12, losses: 6, winPercentage: 66.7 },
        },
      ],
    },
    {
      userId: null,
      shareSlug: 'ananya-ramachandran-badminton',
      displayName: 'Ananya Ramachandran',
      ageCategory: 'U-19 Girls',
      gender: 'Female',
      city: 'Chennai',
      locality: 'Velachery',
      bio: 'State-ranked U-19 Badminton shuttler & TNCA Women Cricket opening batter training in Velachery.',
      isMinor: false,
      isPublic: true,
      isVerified: true,
      coachName: 'Coach Priya Swaminathan',
      photoUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=400&q=80',
      sports: [
        {
          sport: 'Badminton',
          playingRole: 'Singles Specialist',
          playingHand: 'Right-Handed',
          experienceYears: 6,
          achievements: ['TNBA U-19 State Gold Medalist', 'South Zone Quarterfinalist'],
          stats: {
            matches: 52,
            wins: 41,
            losses: 11,
            winPercentage: 78.8,
            monthlyTrend: [
              { month: 'Jul', wins: 6, points: 142 },
              { month: 'Aug', wins: 8, points: 180 },
              { month: 'Sep', wins: 7, points: 165 },
              { month: 'Oct', wins: 9, points: 210 },
              { month: 'Nov', wins: 11, points: 245 },
            ],
          },
        },
      ],
    },
    {
      userId: null,
      shareSlug: 'dinesh-varma-football',
      displayName: 'Dinesh Varma',
      ageCategory: 'Senior',
      gender: 'Male',
      city: 'Chennai',
      locality: 'Adyar',
      bio: 'Attacking midfielder for Marina Waves FC. Known for dead-ball precision and high press.',
      isMinor: false,
      isPublic: true,
      isVerified: true,
      coachName: 'Karthik Subramanian',
      photoUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=400&q=80',
      sports: [
        {
          sport: 'Football',
          playingRole: 'Attacking Midfielder (CAM)',
          preferredFoot: 'Left',
          experienceYears: 8,
          achievements: ['CFA Senior Division Top Assister 2025'],
          stats: { matches: 34, goals: 16, assists: 22, passingAccuracy: 84.5 },
        },
      ],
    },
    {
      userId: null,
      shareSlug: 'kavitha-kabaddi-tn',
      displayName: 'Kavitha Selvaraj',
      ageCategory: 'Senior Women',
      gender: 'Female',
      city: 'Chennai',
      locality: 'Tambaram',
      bio: 'Lead Raider for Tamil Nadu Senior Women Kabaddi squad. Specializes in running hand touches and bonus points.',
      isMinor: false,
      isPublic: true,
      isVerified: true,
      coachName: 'P. Manikandan',
      photoUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=400&q=80',
      sports: [
        {
          sport: 'Kabaddi',
          playingRole: 'Lead Raider',
          experienceYears: 6,
          achievements: ['Senior National Kabaddi Bronze Medalist'],
          stats: { matches: 29, raidPoints: 184, superRaids: 7, tacklePoints: 14 },
        },
      ],
    },
    {
      userId: null,
      shareSlug: 'r-vignesh-cricket',
      displayName: 'R. Vignesh',
      ageCategory: 'Senior',
      gender: 'Male',
      city: 'Chennai',
      locality: 'Mylapore',
      bio: 'Aggressive left-hand opening batter for Anna Nagar Super Strikers & TNCA 1st Division.',
      isMinor: false,
      isPublic: true,
      isVerified: true,
      coachName: 'R. Ashwin Kumar',
      photoUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=400&q=80',
      sports: [
        {
          sport: 'Cricket',
          playingRole: 'Opening Batter',
          battingStyle: 'Left-Hand Bat',
          bowlingStyle: 'Right-Arm Off Spin',
          experienceYears: 6,
          achievements: ['TNCA League Top Run Scorer 2025', '2x Century Maker'],
          stats: {
            matches: 38,
            runs: 1410,
            balls: 1012,
            average: 39.16,
            strikeRate: 139.3,
            wickets: 8,
            economy: 7.4,
            highestScore: 114,
            fifties: 9,
            hundreds: 2,
            monthlyTrend: [
              { month: 'Jul', runs: 190 },
              { month: 'Aug', runs: 245 },
              { month: 'Sep', runs: 310 },
              { month: 'Oct', runs: 280 },
              { month: 'Nov', runs: 385 },
            ],
          },
        },
      ],
    },
    {
      userId: parent1.id,
      shareSlug: 'priya-narayanan',
      displayName: 'Priya Narayanan',
      ageCategory: 'Under-14',
      gender: 'Male',
      city: 'Chennai',
      locality: 'Anna Nagar',
      bio: 'Junior academy cricketer (minor profile, private by default).',
      isMinor: true,
      isPublic: false,
      isVerified: false,
      coachName: 'R. Ashwin Kumar',
      sports: [
        {
          sport: 'Cricket',
          playingRole: 'Opening Batter',
          battingStyle: 'Left-Hand Bat',
          experienceYears: 2,
          achievements: ['Inter-School U-14 Best Batter'],
          stats: { matches: 11, runs: 284, strikeRate: 112.3, highestScore: 64 },
        },
      ],
    },
  ];

  let athCounter = 1001;
  for (const a of athletesSeed) {
    const code = `SG-ATH-${athCounter++}`;
    const created = await prisma.athleteProfile.create({
      data: {
        userId: a.userId,
        shareSlug: a.shareSlug,
        athleteCode: code,
        displayName: a.displayName,
        photoUrl: (a as any).photoUrl || null,
        coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1400&q=80',
        ageCategory: a.ageCategory,
        gender: a.gender,
        country: 'India',
        city: a.city,
        locality: a.locality,
        bio: a.bio,
        careerStatus: 'ACTIVE',
        isMinor: a.isMinor,
        isPublic: a.isPublic,
        isVerified: a.isVerified,
        identityVerified: a.isVerified,
        statsVerified: a.isVerified,
        claimStatus: a.userId ? 'CLAIMED' : 'UNCLAIMED',
        coachName: a.coachName,
      },
    });
    for (const sp of a.sports) {
      await prisma.athleteSportProfile.create({
        data: {
          athleteProfileId: created.id,
          sport: sp.sport,
          playingRole: sp.playingRole,
          battingStyle: (sp as any).battingStyle || null,
          bowlingStyle: (sp as any).bowlingStyle || null,
          preferredFoot: (sp as any).preferredFoot || null,
          playingHand: (sp as any).playingHand || null,
          experienceYears: sp.experienceYears,
          achievementsJson: JSON.stringify(sp.achievements),
          statsJson: JSON.stringify(sp.stats),
          isVerified: a.isVerified,
        },
      });
    }

    if (!a.isMinor) {
      const primarySport = a.sports[0]?.sport || 'Cricket';
      await prisma.athleteCareerEntry.createMany({
        data: [
          {
            athleteProfileId: created.id,
            eventType: 'ACADEMY',
            title: `Joined Elite Coaching Program`,
            organization: a.coachName ? `Under ${a.coachName}` : 'Chennai Sports Academy',
            sport: primarySport,
            season: '2022–2026',
            dateRange: '2022 – Present',
            description: `Structured high-performance training and match simulation in ${a.locality || a.city}.`,
            sourceLabel: a.isVerified ? 'VERIFIED' : 'SELF_REPORTED',
            verificationStatus: a.isVerified ? 'VERIFIED' : 'PENDING_REVIEW',
          },
          {
            athleteProfileId: created.id,
            eventType: 'BREAKTHROUGH',
            title: `State / Division Breakthrough Season`,
            organization: 'Tamil Nadu State League',
            sport: primarySport,
            season: '2025–2026',
            dateRange: '2025 – 2026',
            description: `Consistent match-winning performances leading to verified Sports Ghuru ranking.`,
            sourceLabel: a.isVerified ? 'VERIFIED' : 'SELF_REPORTED',
            verificationStatus: a.isVerified ? 'VERIFIED' : 'PENDING_REVIEW',
          },
        ],
      });

      await prisma.athleteAchievement.createMany({
        data: [
          {
            athleteProfileId: created.id,
            title: a.sports[0]?.achievements?.[0] || 'Championship Winner',
            event: 'Tamil Nadu State Championship 2025',
            sport: primarySport,
            date: '2025-11',
            category: 'REGIONAL',
            tier: 'GOLD',
            description: 'Verified standout performance in official state/division competition.',
            sourceLabel: a.isVerified ? 'VERIFIED' : 'SELF_REPORTED',
            verificationStatus: a.isVerified ? 'VERIFIED' : 'PENDING_REVIEW',
          },
          {
            athleteProfileId: created.id,
            title: '30+ Verified Appearances Milestone',
            event: 'Sports Ghuru Career Milestone',
            sport: primarySport,
            date: '2026-08',
            category: 'PERSONAL',
            tier: 'ELITE',
            description: 'Sustained competitive appearances tracked on Sports Ghuru.',
            sourceLabel: 'VERIFIED',
            verificationStatus: 'VERIFIED',
          },
        ],
      });

      await prisma.athleteMedia.create({
        data: {
          athleteProfileId: created.id,
          mediaType: 'PHOTO',
          url: (a as any).photoUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&q=80',
          title: `${a.displayName} — Matchday Action`,
          momentType: 'BREAKTHROUGH',
          sport: primarySport,
          competitionTag: 'Tamil Nadu League 2026',
          rightsConfirmed: true,
          moderationStatus: 'APPROVED',
        },
      });
    }

    if (a.userId === athleteUser.id) {
      await prisma.athleteGoal.create({
        data: {
          athleteProfileId: created.id,
          title: 'Reach 1,500 Career Runs & 45 Wickets',
          sport: 'Cricket',
          targetValue: '1500 Runs / 45 Wkts',
          currentValue: '1250 Runs / 38 Wkts',
          targetDate: '2026-12-31',
          status: 'ACTIVE',
          reflectionNotes: 'Working on yorker execution at the death and rotating strike against spin.',
          coachFeedback: 'Great seam position in last 3 games — keep hip alignment strong.',
          isPrivate: true,
        },
      });
    }
  }

  // Create Teams
  const team1 = await prisma.team.create({
    data: {
      name: 'Anna Nagar Super Strikers',
      shortCode: 'ANSS',
      sport: 'Cricket',
      city: 'Chennai',
      ownerUserId: owner1.id,
      captainName: 'S. Kavin Kumar',
      rosterJson: JSON.stringify([
        { playerName: 'S. Kavin Kumar', role: 'All-Rounder', jerseyNumber: 7 },
        { playerName: 'R. Vignesh', role: 'Opening Batter', jerseyNumber: 18 },
        { playerName: 'M. Karthik', role: 'Wicketkeeper', jerseyNumber: 1 },
        { playerName: 'P. Arjun', role: 'Fast Bowler', jerseyNumber: 24 },
      ]),
    },
  });

  const team2 = await prisma.team.create({
    data: {
      name: 'Mylapore Royals XI',
      shortCode: 'MRXI',
      sport: 'Cricket',
      city: 'Chennai',
      ownerUserId: owner2.id,
      captainName: 'S. Pradeep',
      rosterJson: JSON.stringify([
        { playerName: 'S. Pradeep', role: 'Captain / Batter', jerseyNumber: 10 },
        { playerName: 'V. Harish', role: 'Off Spinner', jerseyNumber: 99 },
        { playerName: 'K. Deepak', role: 'Pace Bowler', jerseyNumber: 14 },
      ]),
    },
  });

  // Create LIVE Cricket Scoring Match with real ball-by-ball events
  const cricketEventsInput = [
    { sequenceNo: 1, sport: 'Cricket', eventType: 'SET_PLAYERS', actorName: 'S. Kavin Kumar', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 0, payloadJson: JSON.stringify({ striker: 'S. Kavin Kumar', nonStriker: 'R. Vignesh', bowler: 'K. Deepak' }), commentary: 'Innings started: S. Kavin Kumar & R. Vignesh at the crease. K. Deepak to open the bowling.', isReverted: false },
    { sequenceNo: 2, sport: 'Cricket', eventType: 'BALL', actorName: 'S. Kavin Kumar', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 4, payloadJson: JSON.stringify({ runsOffBat: 4, striker: 'S. Kavin Kumar', bowler: 'K. Deepak' }), commentary: '0.1: K. Deepak to S. Kavin Kumar, FOUR! Crisp cover drive to the boundary!', isReverted: false },
    { sequenceNo: 3, sport: 'Cricket', eventType: 'BALL', actorName: 'S. Kavin Kumar', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 1, payloadJson: JSON.stringify({ runsOffBat: 1, striker: 'S. Kavin Kumar', bowler: 'K. Deepak' }), commentary: '0.2: Tucked away to fine leg for a quick single.', isReverted: false },
    { sequenceNo: 4, sport: 'Cricket', eventType: 'BALL', actorName: 'R. Vignesh', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 6, payloadJson: JSON.stringify({ runsOffBat: 6, striker: 'R. Vignesh', bowler: 'K. Deepak' }), commentary: '0.3: R. Vignesh launches it over long-on for a massive SIX!', isReverted: false },
    { sequenceNo: 5, sport: 'Cricket', eventType: 'BALL', actorName: 'R. Vignesh', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 0, payloadJson: JSON.stringify({ runsOffBat: 0, isWide: true, extraRuns: 1, striker: 'R. Vignesh', bowler: 'K. Deepak' }), commentary: '0.3: Wide ball down the leg side, 1 extra.', isReverted: false },
    { sequenceNo: 6, sport: 'Cricket', eventType: 'BALL', actorName: 'R. Vignesh', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 0, payloadJson: JSON.stringify({ runsOffBat: 0, isWicket: true, wicketType: 'Caught', fielder: 'S. Pradeep', dismissedBatter: 'R. Vignesh', nextBatter: 'M. Karthik', striker: 'R. Vignesh', bowler: 'K. Deepak' }), commentary: '0.4: WICKET! R. Vignesh caught at mid-off by S. Pradeep!', isReverted: false },
    { sequenceNo: 7, sport: 'Cricket', eventType: 'BALL', actorName: 'M. Karthik', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 2, payloadJson: JSON.stringify({ runsOffBat: 2, striker: 'M. Karthik', bowler: 'K. Deepak' }), commentary: '0.5: M. Karthik punches through covers for a brace.', isReverted: false },
    { sequenceNo: 8, sport: 'Cricket', eventType: 'BALL', actorName: 'M. Karthik', secondaryActorName: 'K. Deepak', teamName: 'Anna Nagar Super Strikers', value: 4, payloadJson: JSON.stringify({ runsOffBat: 4, striker: 'M. Karthik', bowler: 'K. Deepak' }), commentary: '0.6: Edged past slip for FOUR! End of a dramatic first over.', isReverted: false },
  ];

  const cricketComputed = computeMatchState('Cricket', team1.name, team2.name, 'T20', { overs: 20 }, cricketEventsInput.map((e, idx) => ({ ...e, id: String(idx), createdAt: new Date() })), 'LIVE');

  const cricketMatch = await prisma.scoringMatch.create({
    data: {
      title: 'TNCA Club T20: Anna Nagar Super Strikers vs Mylapore Royals XI',
      sport: 'Cricket',
      format: 'T20',
      competitionCategory: 'Senior Club',
      venue: 'Chepauk MAC B-Ground',
      city: 'Chennai',
      scheduledAt: '2026-11-25T15:30',
      status: 'LIVE',
      createdByUserId: scorerUser.id,
      scorerUserId: scorerUser.id,
      team1Id: team1.id,
      team2Id: team2.id,
      team1Name: team1.name,
      team2Name: team2.name,
      team1ScoreDisplay: cricketComputed.team1ScoreDisplay,
      team2ScoreDisplay: cricketComputed.team2ScoreDisplay,
      resultSummary: cricketComputed.resultSummary,
      rulesConfigJson: JSON.stringify({ overs: 20 }),
      stateJson: JSON.stringify(cricketComputed.state),
      isVerified: true,
    },
  });

  for (const ev of cricketEventsInput) {
    await prisma.matchEvent.create({
      data: {
        matchId: cricketMatch.id,
        sequenceNo: ev.sequenceNo,
        sport: ev.sport,
        eventType: ev.eventType,
        actorName: ev.actorName,
        secondaryActorName: ev.secondaryActorName,
        teamName: ev.teamName,
        value: ev.value,
        payloadJson: ev.payloadJson,
        commentary: ev.commentary,
        isReverted: false,
        recordedByUserId: scorerUser.id,
      },
    });
  }

  // Create LIVE Football Scoring Match
  const fbEventsInput = [
    { sequenceNo: 1, sport: 'Football', eventType: 'GOAL', actorName: 'Dinesh Varma', secondaryActorName: 'R. Sanjay', teamName: 'Marina Waves FC', value: 18, payloadJson: JSON.stringify({ minute: "18'" }), commentary: "18': GOAL! Dinesh Varma curls a left-footed strike into the top corner (Assist: R. Sanjay).", isReverted: false },
    { sequenceNo: 2, sport: 'Football', eventType: 'YELLOW_CARD', actorName: 'K. Manoj', secondaryActorName: null, teamName: 'Adyar United FC', value: 31, payloadJson: JSON.stringify({ minute: "31'" }), commentary: "31': Yellow Card shown to K. Manoj for tactical foul.", isReverted: false },
    { sequenceNo: 3, sport: 'Football', eventType: 'GOAL', actorName: 'A. Pravin', secondaryActorName: null, teamName: 'Adyar United FC', value: 44, payloadJson: JSON.stringify({ minute: "44'" }), commentary: "44': GOAL! A. Pravin equalizes right before half-time!", isReverted: false },
    { sequenceNo: 4, sport: 'Football', eventType: 'SECOND_HALF', actorName: null, secondaryActorName: null, teamName: null, value: 46, payloadJson: JSON.stringify({}), commentary: '2nd Half underway at Marina Turf.', isReverted: false },
    { sequenceNo: 5, sport: 'Football', eventType: 'GOAL', actorName: 'Dinesh Varma', secondaryActorName: null, teamName: 'Marina Waves FC', value: 72, payloadJson: JSON.stringify({ minute: "72'" }), commentary: "72': GOAL! Dinesh Varma bags his brace from the penalty spot!", isReverted: false },
  ];

  const fbComputed = computeMatchState('Football', 'Marina Waves FC', 'Adyar United FC', '90 Min', {}, fbEventsInput.map((e, idx) => ({ ...e, id: String(idx), createdAt: new Date() })), 'LIVE');

  const fbMatch = await prisma.scoringMatch.create({
    data: {
      title: 'CFA League Matchday 7: Marina Waves FC vs Adyar United FC',
      sport: 'Football',
      format: '90 Min',
      competitionCategory: 'Senior Division',
      venue: 'Besant Nagar AstroTurf',
      city: 'Chennai',
      scheduledAt: '2026-11-25T16:00',
      status: 'LIVE',
      createdByUserId: scorerUser.id,
      scorerUserId: scorerUser.id,
      team1Name: 'Marina Waves FC',
      team2Name: 'Adyar United FC',
      team1ScoreDisplay: fbComputed.team1ScoreDisplay,
      team2ScoreDisplay: fbComputed.team2ScoreDisplay,
      resultSummary: fbComputed.resultSummary,
      rulesConfigJson: JSON.stringify({ halfMinutes: 45 }),
      stateJson: JSON.stringify(fbComputed.state),
      isVerified: true,
    },
  });

  for (const ev of fbEventsInput) {
    await prisma.matchEvent.create({
      data: {
        matchId: fbMatch.id,
        sequenceNo: ev.sequenceNo,
        sport: ev.sport,
        eventType: ev.eventType,
        actorName: ev.actorName,
        secondaryActorName: ev.secondaryActorName,
        teamName: ev.teamName,
        value: ev.value,
        payloadJson: ev.payloadJson,
        commentary: ev.commentary,
        isReverted: false,
        recordedByUserId: scorerUser.id,
      },
    });
  }

  // Create LIVE Badminton Match
  const badEventsInput = [
    { sequenceNo: 1, sport: 'Badminton', eventType: 'POINT', actorName: 'Ananya Ramachandran', teamName: 'Ananya Ramachandran', value: 21, payloadJson: JSON.stringify({}), commentary: 'Set 1: Ananya wins 21-16 with sharp cross-court smashes.', isReverted: false },
    { sequenceNo: 2, sport: 'Badminton', eventType: 'POINT', actorName: 'Meera Krishnan', teamName: 'Meera Krishnan', value: 16, payloadJson: JSON.stringify({}), commentary: 'Set 1: Meera Krishnan scores 16.', isReverted: false },
    { sequenceNo: 3, sport: 'Badminton', eventType: 'NEXT_SET', teamName: null, value: 0, payloadJson: JSON.stringify({}), commentary: 'Set 2 begins.', isReverted: false },
    { sequenceNo: 4, sport: 'Badminton', eventType: 'POINT', actorName: 'Ananya Ramachandran', teamName: 'Ananya Ramachandran', value: 14, payloadJson: JSON.stringify({}), commentary: 'Set 2: Ananya leads 14-11.', isReverted: false },
    { sequenceNo: 5, sport: 'Badminton', eventType: 'POINT', actorName: 'Meera Krishnan', teamName: 'Meera Krishnan', value: 11, payloadJson: JSON.stringify({}), commentary: 'Set 2: Meera fighting back at 11.', isReverted: false },
  ];

  const badComputed = computeMatchState('Badminton', 'Ananya Ramachandran', 'Meera Krishnan', 'Best of 3', { bestOfSets: 3 }, badEventsInput.map((e, idx) => ({ ...e, id: String(idx), createdAt: new Date() })), 'LIVE');

  const badMatch = await prisma.scoringMatch.create({
    data: {
      title: 'TNBA U-19 Girls Semifinal: Ananya Ramachandran vs Meera Krishnan',
      sport: 'Badminton',
      format: 'Best of 3 (21 pts)',
      competitionCategory: 'U-19 Girls Singles',
      venue: 'Smash Point Badminton Arena, Velachery',
      city: 'Chennai',
      scheduledAt: '2026-11-25T17:00',
      status: 'LIVE',
      createdByUserId: scorerUser.id,
      scorerUserId: scorerUser.id,
      team1Name: 'Ananya Ramachandran',
      team2Name: 'Meera Krishnan',
      team1ScoreDisplay: badComputed.team1ScoreDisplay,
      team2ScoreDisplay: badComputed.team2ScoreDisplay,
      resultSummary: badComputed.resultSummary,
      rulesConfigJson: JSON.stringify({ bestOfSets: 3, pointsPerSet: 21 }),
      stateJson: JSON.stringify(badComputed.state),
      isVerified: true,
    },
  });

  for (const ev of badEventsInput) {
    await prisma.matchEvent.create({
      data: {
        matchId: badMatch.id,
        sequenceNo: ev.sequenceNo,
        sport: ev.sport,
        eventType: ev.eventType,
        actorName: ev.actorName || null,
        teamName: ev.teamName || null,
        value: ev.value,
        payloadJson: ev.payloadJson,
        commentary: ev.commentary,
        isReverted: false,
        recordedByUserId: scorerUser.id,
      },
    });
  }

  console.log('✅ Sports Ghuru database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

