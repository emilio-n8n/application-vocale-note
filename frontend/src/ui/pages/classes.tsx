import { useMemo, useState } from "react";

import { useAuthContext } from "../../providers/auth-provider";
import { useCreateClass, useDeleteClass, useClasses, useUpdateClass } from "../../hooks/use-classes";
import { useCreateStudent, useDeleteStudent, useStudents, useUpdateStudent } from "../../hooks/use-students";
import { Button } from "../components/button";
import { Card, CardDescription, CardHeader, CardTitle } from "../components/card";
import { PageHeader } from "../components/page-header";

export function ClassesPage() {
  const { user } = useAuthContext();
  const { data: classes = [], isLoading: classesLoading } = useClasses();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  const { data: students = [], isLoading: studentsLoading } = useStudents(selectedClassId ?? undefined);

  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  const deleteClass = useDeleteClass();

  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();

  const selectedClass = useMemo(() => classes.find((classe) => classe.id === selectedClassId) ?? null, [classes, selectedClassId]);

  const handleCreateClass = async () => {
    if (!user) return;
    const name = prompt("Nom de la classe");
    if (!name) return;

    await createClass.mutateAsync({ user_id: user.id, name });
  };

  const handleRenameClass = async (id: string) => {
    const name = prompt("Nouveau nom de la classe");
    if (!name) return;

    await updateClass.mutateAsync({ id, name });
  };

  const handleDeleteClass = async (id: string) => {
    const confirmDelete = confirm("Supprimer cette classe et tous ses élèves ?");
    if (!confirmDelete) return;

    await deleteClass.mutateAsync(id);
    setSelectedClassId((prev) => (prev === id ? null : prev));
  };

  const handleCreateStudent = async () => {
    if (!selectedClassId || !user) {
      alert("Sélectionnez une classe avant d'ajouter un élève.");
      return;
    }

    const firstName = prompt("Prénom de l'élève");
    if (!firstName) return;
    const lastName = prompt("Nom de famille de l'élève") ?? "";

    await createStudent.mutateAsync({
      class_id: selectedClassId,
      user_id: user.id,
      first_name: firstName,
      last_name: lastName,
      email: null,
      sport_level: null,
      strengths: [],
      weaknesses: [],
      personality_summary: null,
      performance_summary: null,
    });
  };

  const handleUpdateStudent = async (id: string) => {
    const lastName = prompt("Nom de famille");
    if (!lastName) return;

    await updateStudent.mutateAsync({ id, class_id: selectedClassId ?? "", last_name: lastName });
  };

  const handleDeleteStudent = async (id: string) => {
    if (!selectedClassId) return;
    const confirmDelete = confirm("Supprimer cet élève ?");
    if (!confirmDelete) return;

    await deleteStudent.mutateAsync({ id, class_id: selectedClassId });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gestion des classes"
        description="Créez vos classes et gérez les élèves associés pour préparer vos séances Gemini Live."
        actions={
          <Button size="sm" onClick={handleCreateClass} disabled={createClass.isPending}>
            Nouvelle classe
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr,1fr]">
        <Card className="space-y-4">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Liste des classes</CardTitle>
              <CardDescription>Choisissez une classe pour afficher les élèves et actions associées.</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-2">
            {classesLoading ? (
              <p className="text-sm text-gray-500">Chargement des classes…</p>
            ) : classes.length === 0 ? (
              <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-600">Aucune classe créée pour le moment.</p>
            ) : (
              <ul className="space-y-2">
                {classes.map((classe) => (
                  <li key={classe.id} className="rounded-md border border-gray-200 p-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSelectedClassId(classe.id)}
                        className="text-left"
                      >
                        <p className="text-sm font-semibold text-gray-900">{classe.name}</p>
                        <p className="text-xs text-gray-500">{classe.level ?? "Niveau non défini"}</p>
                      </button>
                      <div className="flex items-center gap-2 text-xs">
                        <Button variant="ghost" size="sm" onClick={() => handleRenameClass(classe.id)}>
                          Renommer
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteClass(classe.id)}>
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Élèves</CardTitle>
              <CardDescription>
                Ajoutez ou mettez à jour les informations élèves pour enrichir le contexte RAG et préparer vos séances.
              </CardDescription>
            </div>
            <Button size="sm" onClick={handleCreateStudent} disabled={!selectedClassId || createStudent.isPending}>
              Nouvel élève
            </Button>
          </CardHeader>
          <div className="space-y-2">
            {selectedClass ? (
              <p className="text-sm text-gray-500">
                Classe sélectionnée : <span className="font-medium text-gray-900">{selectedClass.name}</span>
              </p>
            ) : (
              <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-600">
                Sélectionnez une classe pour afficher ses élèves.
              </p>
            )}

            {studentsLoading ? (
              <p className="text-sm text-gray-500">Chargement des élèves…</p>
            ) : selectedClass ? (
              <ul className="space-y-2">
                {students.map((student) => (
                  <li key={student.id} className="rounded-md border border-gray-200 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {student.first_name} {student.last_name}
                        </p>
                        <p className="text-xs text-gray-500">{student.sport_level ?? "Niveau inconnu"}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <Button variant="ghost" size="sm" onClick={() => handleUpdateStudent(student.id)}>
                          Modifier
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteStudent(student.id)}>
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
