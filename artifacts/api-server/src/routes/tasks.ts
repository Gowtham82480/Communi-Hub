import { Router, type IRouter } from "express";
import { db, tasksTable, emergenciesTable, volunteersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

async function getTaskWithEmergency(taskId: number) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) return null;
  
  const [emergency] = await db.select().from(emergenciesTable).where(eq(emergenciesTable.id, task.emergencyId));
  
  return {
    ...task,
    acceptedAt: task.acceptedAt.toISOString(),
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    emergency: emergency ? {
      ...emergency,
      latitude: parseFloat(String(emergency.latitude)),
      longitude: parseFloat(String(emergency.longitude)),
      createdAt: emergency.createdAt.toISOString(),
      updatedAt: emergency.updatedAt.toISOString(),
    } : undefined,
  };
}

router.get("/", async (req, res) => {
  try {
    const { volunteerId, status } = req.query as Record<string, string>;
    
    let tasks = await db.select().from(tasksTable);
    
    if (volunteerId) {
      tasks = tasks.filter(t => t.volunteerId === parseInt(volunteerId));
    }
    if (status) {
      tasks = tasks.filter(t => t.status === status);
    }
    
    const tasksWithEmergencies = await Promise.all(
      tasks.map(async task => {
        const [emergency] = await db.select().from(emergenciesTable).where(eq(emergenciesTable.id, task.emergencyId));
        return {
          ...task,
          acceptedAt: task.acceptedAt.toISOString(),
          completedAt: task.completedAt ? task.completedAt.toISOString() : null,
          emergency: emergency ? {
            ...emergency,
            latitude: parseFloat(String(emergency.latitude)),
            longitude: parseFloat(String(emergency.longitude)),
            createdAt: emergency.createdAt.toISOString(),
            updatedAt: emergency.updatedAt.toISOString(),
          } : undefined,
        };
      })
    );
    
    res.json(tasksWithEmergencies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { emergencyId, volunteerId } = req.body;
    
    const [volunteer] = await db.select().from(volunteersTable).where(eq(volunteersTable.id, volunteerId));
    if (!volunteer || volunteer.verificationStatus !== "verified") {
      return res.status(403).json({ error: "Only verified volunteers can accept tasks" });
    }
    
    const [existingTask] = await db.select().from(tasksTable).where(
      and(eq(tasksTable.emergencyId, emergencyId), eq(tasksTable.volunteerId, volunteerId))
    );
    if (existingTask) {
      return res.status(409).json({ error: "Task already exists for this emergency" });
    }
    
    const [task] = await db.insert(tasksTable).values({
      emergencyId,
      volunteerId,
      status: "active",
    }).returning();
    
    await db.update(emergenciesTable)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(eq(emergenciesTable.id, emergencyId));
    
    const taskWithEmergency = await getTaskWithEmergency(task.id);
    res.status(201).json(taskWithEmergency);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create task" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status } = req.body;
    
    const updates: any = { status };
    if (status === "completed") {
      updates.completedAt = new Date();
    }
    
    const [task] = await db.update(tasksTable)
      .set(updates)
      .where(eq(tasksTable.id, id))
      .returning();
    
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    if (status === "completed") {
      await db.update(emergenciesTable)
        .set({ status: "completed", updatedAt: new Date() })
        .where(eq(emergenciesTable.id, task.emergencyId));
    }
    
    const taskWithEmergency = await getTaskWithEmergency(task.id);
    res.json(taskWithEmergency);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update task" });
  }
});

export default router;
