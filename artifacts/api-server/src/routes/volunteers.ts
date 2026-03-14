import { Router, type IRouter } from "express";
import { db, volunteersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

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

function runVolunteerAiVerification(data: { skills: string[]; proofDocumentUrl?: string | null }) {
  const hasProof = !!data.proofDocumentUrl;
  const validSkills = ["doctor", "driver", "engineer", "first_aid", "rescue_worker"];
  const hasValidSkills = data.skills.every(s => validSkills.includes(s));
  
  if (hasProof && hasValidSkills && data.skills.length > 0) {
    return "verified";
  } else if (!hasProof || !hasValidSkills) {
    return "suspicious";
  }
  return "pending";
}

function formatVolunteer(v: any) {
  return {
    ...v,
    latitude: v.latitude ? parseFloat(String(v.latitude)) : null,
    longitude: v.longitude ? parseFloat(String(v.longitude)) : null,
    createdAt: v.createdAt instanceof Date ? v.createdAt.toISOString() : v.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const volunteers = await db.select().from(volunteersTable);
    res.json(volunteers.map(formatVolunteer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch volunteers" });
  }
});

router.get("/nearby", async (req, res) => {
  try {
    const { lat, lng, radius, skill } = req.query as Record<string, string>;
    
    if (!lat || !lng) {
      return res.status(400).json({ error: "lat and lng are required" });
    }
    
    const userLat = parseFloat(lat);
    const userLng = parseFloat(lng);
    const radiusKm = radius ? parseFloat(radius) : 5;
    
    const allVolunteers = await db.select().from(volunteersTable).where(eq(volunteersTable.isAvailable, true));
    
    const nearbyVolunteers = allVolunteers
      .filter(v => {
        if (!v.latitude || !v.longitude) return false;
        const dist = haversineDistance(userLat, userLng, parseFloat(String(v.latitude)), parseFloat(String(v.longitude)));
        if (dist > radiusKm) return false;
        if (skill && !v.skills.includes(skill)) return false;
        return true;
      })
      .map(v => ({
        ...formatVolunteer(v),
        distanceKm: parseFloat(haversineDistance(userLat, userLng, parseFloat(String(v.latitude)), parseFloat(String(v.longitude))).toFixed(2)),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    
    res.json(nearbyVolunteers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch nearby volunteers" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, phone, email, skills, latitude, longitude, proofDocumentUrl } = req.body;
    
    const verificationStatus = runVolunteerAiVerification({ skills, proofDocumentUrl }) as "pending" | "verified" | "suspicious";
    
    const [volunteer] = await db.insert(volunteersTable).values({
      name,
      phone,
      email,
      skills,
      latitude: latitude ? String(latitude) : null,
      longitude: longitude ? String(longitude) : null,
      verificationStatus,
      isAvailable: true,
      proofDocumentUrl: proofDocumentUrl || null,
    }).returning();
    
    res.status(201).json(formatVolunteer(volunteer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to register volunteer" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [volunteer] = await db.select().from(volunteersTable).where(eq(volunteersTable.id, id));
    
    if (!volunteer) {
      return res.status(404).json({ error: "Volunteer not found" });
    }
    
    res.json(formatVolunteer(volunteer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch volunteer" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { latitude, longitude, isAvailable } = req.body;
    
    const updates: any = {};
    if (latitude !== undefined) updates.latitude = String(latitude);
    if (longitude !== undefined) updates.longitude = String(longitude);
    if (isAvailable !== undefined) updates.isAvailable = isAvailable;
    
    const [volunteer] = await db.update(volunteersTable)
      .set(updates)
      .where(eq(volunteersTable.id, id))
      .returning();
    
    if (!volunteer) {
      return res.status(404).json({ error: "Volunteer not found" });
    }
    
    res.json(formatVolunteer(volunteer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update volunteer" });
  }
});

export default router;
