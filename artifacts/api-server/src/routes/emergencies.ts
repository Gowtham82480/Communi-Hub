import { Router, type IRouter } from "express";
import { db, emergenciesTable, volunteersTable, tasksTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router: IRouter = Router();

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function mapToSkills(emergencyType: string): string[] {
  const mapping: Record<string, string[]> = {
    medical: ["doctor", "first_aid"],
    fire: ["rescue_worker", "engineer"],
    flood: ["rescue_worker", "driver", "engineer"],
    rescue: ["rescue_worker", "first_aid", "doctor"],
  };
  return mapping[emergencyType] || [];
}

function runAiVerification(data: { description: string; latitude: number; longitude: number; imageUrl?: string | null; voiceNoteUrl?: string | null }) {
  let score = 0;
  if (data.description && data.description.length > 20) score += 30;
  if (data.latitude && data.longitude) score += 30;
  if (data.imageUrl) score += 20;
  if (data.voiceNoteUrl) score += 20;

  const verified = score >= 60;
  const label = verified ? "Verified Emergency" : "Suspicious Report";
  return { verified, label };
}

router.get("/", async (req, res) => {
  try {
    const { status, lat, lng, radius } = req.query as Record<string, string>;
    
    let emergencies = await db.select().from(emergenciesTable).orderBy(sql`created_at DESC`);
    
    if (status) {
      emergencies = emergencies.filter(e => e.status === status);
    }
    
    if (lat && lng) {
      const userLat = parseFloat(lat);
      const userLng = parseFloat(lng);
      const radiusKm = radius ? parseFloat(radius) : 50;
      
      emergencies = emergencies.filter(e => {
        const dist = haversineDistance(userLat, userLng, parseFloat(String(e.latitude)), parseFloat(String(e.longitude)));
        return dist <= radiusKm;
      });
    }
    
    const mapped = emergencies.map(e => ({
      ...e,
      latitude: parseFloat(String(e.latitude)),
      longitude: parseFloat(String(e.longitude)),
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    }));
    
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch emergencies" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { reporterName, reporterPhone, latitude, longitude, emergencyType, description, imageUrl, voiceNoteUrl } = req.body;
    
    const { verified, label } = runAiVerification({ description, latitude, longitude, imageUrl, voiceNoteUrl });
    
    const [emergency] = await db.insert(emergenciesTable).values({
      reporterName,
      reporterPhone,
      latitude: String(latitude),
      longitude: String(longitude),
      emergencyType,
      description,
      status: "pending",
      imageUrl: imageUrl || null,
      voiceNoteUrl: voiceNoteUrl || null,
      aiVerified: verified,
      aiLabel: label,
    }).returning();
    
    const requiredSkills = mapToSkills(emergencyType);
    const allVolunteers = await db.select().from(volunteersTable).where(
      eq(volunteersTable.isAvailable, true)
    );
    
    const nearbyVolunteers = allVolunteers.filter(v => {
      if (!v.latitude || !v.longitude) return false;
      const dist = haversineDistance(latitude, longitude, parseFloat(String(v.latitude)), parseFloat(String(v.longitude)));
      const hasSkill = requiredSkills.length === 0 || v.skills.some((s: string) => requiredSkills.includes(s));
      return dist <= 5 && hasSkill && v.verificationStatus === "verified";
    });
    
    console.log(`Emergency created. ${nearbyVolunteers.length} nearby verified volunteers would be notified via SMS.`);
    
    res.status(201).json({
      ...emergency,
      latitude: parseFloat(String(emergency.latitude)),
      longitude: parseFloat(String(emergency.longitude)),
      createdAt: emergency.createdAt.toISOString(),
      updatedAt: emergency.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create emergency" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [emergency] = await db.select().from(emergenciesTable).where(eq(emergenciesTable.id, id));
    
    if (!emergency) {
      return res.status(404).json({ error: "Emergency not found" });
    }
    
    res.json({
      ...emergency,
      latitude: parseFloat(String(emergency.latitude)),
      longitude: parseFloat(String(emergency.longitude)),
      createdAt: emergency.createdAt.toISOString(),
      updatedAt: emergency.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch emergency" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status } = req.body;
    
    const [emergency] = await db.update(emergenciesTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(emergenciesTable.id, id))
      .returning();
    
    if (!emergency) {
      return res.status(404).json({ error: "Emergency not found" });
    }
    
    res.json({
      ...emergency,
      latitude: parseFloat(String(emergency.latitude)),
      longitude: parseFloat(String(emergency.longitude)),
      createdAt: emergency.createdAt.toISOString(),
      updatedAt: emergency.updatedAt.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update emergency" });
  }
});

export default router;
