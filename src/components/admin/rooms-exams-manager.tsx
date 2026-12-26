"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createBuildingAction,
  createExamSessionAction,
  createRoomAction,
} from "@/actions/timetable-exams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface Props {
  buildings: Array<{ id: string; code: string; name: string }>;
  rooms: Array<{ id: string; code: string; name: string; buildingCode: string }>;
  offerings: Array<{ id: string; label: string }>;
}

export function RoomsExamsManager({ buildings, rooms, offerings }: Props) {
  const [isPending, startTransition] = useTransition();

  const [bCode, setBCode] = useState("");
  const [bName, setBName] = useState("");

  const [rBuildingId, setRBuildingId] = useState(buildings[0]?.id ?? "");
  const [rCode, setRCode] = useState("");
  const [rName, setRName] = useState("");
  const [rCap, setRCap] = useState("60");
  const [rType, setRType] = useState<"LECTURE_HALL" | "LAB" | "SEMINAR" | "EXAM_HALL" | "AUDITORIUM">("LECTURE_HALL");

  const [eOfferingId, setEOfferingId] = useState(offerings[0]?.id ?? "");
  const [eRoomId, setERoomId] = useState(rooms[0]?.id ?? "");
  const [eDate, setEDate] = useState("");
  const [eStart, setEStart] = useState("09:00");
  const [eEnd, setEEnd] = useState("12:00");

  function handleAddBuilding(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createBuildingAction({ code: bCode, name: bName });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setBCode("");
      setBName("");
    });
  }

  function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createRoomAction({
        buildingId: rBuildingId,
        code: rCode,
        name: rName,
        capacity: Number(rCap),
        roomType: rType,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setRCode("");
      setRName("");
    });
  }

  function handleAddExam(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createExamSessionAction({
        offeringId: eOfferingId,
        roomId: eRoomId || undefined,
        examDate: eDate,
        startTime: eStart,
        endTime: eEnd,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      for (const w of res.warnings) toast.warning(w);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader><CardTitle>Add Building</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAddBuilding} className="space-y-3">
            <Input value={bCode} onChange={(e) => setBCode(e.target.value)} placeholder="Code (e.g. BLK-A)" required />
            <Input value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Building name" required />
            <Button type="submit" disabled={isPending} className="w-full">Save Building</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Add Room</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAddRoom} className="space-y-3">
            <select value={rBuildingId} onChange={(e) => setRBuildingId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm" required>
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
            <Input value={rCode} onChange={(e) => setRCode(e.target.value)} placeholder="Room code (e.g. 101)" required />
            <Input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Room name" required />
            <Input type="number" min={1} value={rCap} onChange={(e) => setRCap(e.target.value)} placeholder="Capacity" required />
            <select value={rType} onChange={(e) => setRType(e.target.value as typeof rType)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
              <option value="LECTURE_HALL">Lecture Hall</option>
              <option value="LAB">Lab</option>
              <option value="SEMINAR">Seminar</option>
              <option value="EXAM_HALL">Exam Hall</option>
              <option value="AUDITORIUM">Auditorium</option>
            </select>
            <Button type="submit" disabled={isPending || buildings.length === 0} className="w-full">Save Room</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Schedule Exam Session</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAddExam} className="space-y-3">
            <select value={eOfferingId} onChange={(e) => setEOfferingId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm" required>
              {offerings.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <select value={eRoomId} onChange={(e) => setERoomId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
              <option value="">Room TBA</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.buildingCode}-{r.code} ({r.name})</option>)}
            </select>
            <Input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} required />
            <div className="grid grid-cols-2 gap-2">
              <Input type="time" value={eStart} onChange={(e) => setEStart(e.target.value)} required />
              <Input type="time" value={eEnd} onChange={(e) => setEEnd(e.target.value)} required />
            </div>
            <Button type="submit" disabled={isPending || offerings.length === 0} className="w-full">Schedule Exam</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
