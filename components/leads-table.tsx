"use client"

import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Unlock,
  Filter,
  MessageCircle,
  Phone,
  CalendarCheck,
  CalendarX,
  User,
  X,
  Check,
  Pencil,
} from "lucide-react"
import { getClientes, updateClienteStatus, updateClienteField, type Cliente } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"

const ITEMS_PER_PAGE = 20

function formatDateLocal(isoString: string | null): string {
  if (!isoString) return "-"
  const date = new Date(isoString)
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).format(date)
}

function InlineEditProfessional({
  value,
  clienteId,
  onSave,
}: {
  value: string | null
  clienteId: number
  onSave: (id: number, val: string | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value || "")

  if (!editing) {
    return (
      <div className="flex items-center gap-1 group">
        <span className="text-sm">{value || "-"}</span>
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-muted cursor-pointer"
          onClick={() => {
            setDraft(value || "")
            setEditing(true)
          }}
        >
          <Pencil className="h-3 w-3 text-muted-foreground" />
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <input
        autoFocus
        className="h-7 w-[120px] rounded border border-input bg-transparent px-2 text-sm outline-none focus:ring-1 focus:ring-ring"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onSave(clienteId, draft || null)
            setEditing(false)
          }
          if (e.key === "Escape") setEditing(false)
        }}
      />
      <button
        className="p-0.5 rounded hover:bg-green-500/20 cursor-pointer"
        onClick={() => {
          onSave(clienteId, draft || null)
          setEditing(false)
        }}
      >
        <Check className="h-3.5 w-3.5 text-green-500" />
      </button>
      <button
        className="p-0.5 rounded hover:bg-red-500/20 cursor-pointer"
        onClick={() => setEditing(false)}
      >
        <X className="h-3.5 w-3.5 text-red-500" />
      </button>
    </div>
  )
}

export function LeadsTable() {
  const [currentPage, setCurrentPage] = useState(1)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [showFollowUpFilter, setShowFollowUpFilter] = useState(false)
  const [showAgendadoFilter, setShowAgendadoFilter] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const loadClientes = async () => {
    setLoading(true)
    try {
      const data = await getClientes()
      if (data.length > 0) {
        setClientes(data)
      }
    } catch (error) {
      console.error("Erro ao carregar clientes:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadClientes()
  }, [])

  const filteredClientes = clientes.filter((c) => {
    if (showFollowUpFilter && c.follow_up < 1) return false
    if (showAgendadoFilter && !c.agendado) return false
    return true
  })

  const totalPages = Math.max(1, Math.ceil(filteredClientes.length / ITEMS_PER_PAGE))
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = startIndex + ITEMS_PER_PAGE
  const currentClientes = filteredClientes.slice(startIndex, endIndex)

  const handleToggleConversation = async (clienteId: number, clienteName: string | null) => {
    const cliente = clientes.find((c) => c.id === clienteId)
    if (!cliente) return

    const newTravaStatus = !cliente.trava

    const success = await updateClienteStatus(clienteId, newTravaStatus)

    if (success) {
      setClientes((prev) => prev.map((c) => (c.id === clienteId ? { ...c, trava: newTravaStatus } : c)))

      const action = newTravaStatus ? "travada" : "destravada"
      toast({
        title: `Conversa ${action}`,
        description: `A conversa com ${clienteName} foi ${action} com sucesso.`,
      })
    } else {
      toast({
        title: "Erro",
        description: "Nao foi possivel atualizar o status da conversa.",
        variant: "destructive",
      })
    }
  }

  const handleToggleAgendado = async (clienteId: number) => {
    const cliente = clientes.find((c) => c.id === clienteId)
    if (!cliente) return

    const newVal = !cliente.agendado
    const fields: any = { agendado: newVal }
    if (!newVal) {
      fields.agendamento_data = null
    }

    const success = await updateClienteField(clienteId, fields)
    if (success) {
      setClientes((prev) =>
        prev.map((c) =>
          c.id === clienteId ? { ...c, agendado: newVal, ...(newVal ? {} : { agendamento_data: null }) } : c
        )
      )
      toast({
        title: newVal ? "Agendado" : "Agendamento removido",
        description: `Cliente ${cliente.nome} atualizado.`,
      })
    } else {
      toast({ title: "Erro", description: "Falha ao atualizar agendamento.", variant: "destructive" })
    }
  }

  const handleSaveProfessional = async (clienteId: number, val: string | null) => {
    const success = await updateClienteField(clienteId, { professional_name: val })
    if (success) {
      setClientes((prev) =>
        prev.map((c) => (c.id === clienteId ? { ...c, professional_name: val } : c))
      )
      toast({ title: "Profissional atualizado" })
    } else {
      toast({ title: "Erro", description: "Falha ao salvar profissional.", variant: "destructive" })
    }
  }

  const toggleFollowUpFilter = () => {
    setShowFollowUpFilter(!showFollowUpFilter)
    setCurrentPage(1)
  }

  const toggleAgendadoFilter = () => {
    setShowAgendadoFilter(!showAgendadoFilter)
    setCurrentPage(1)
  }

  const clearFilters = () => {
    setShowFollowUpFilter(false)
    setShowAgendadoFilter(false)
    setCurrentPage(1)
  }

  const hasAnyFilter = showFollowUpFilter || showAgendadoFilter

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--whatsapp-green)] text-white">
              <MessageCircle className="h-4 w-4" />
            </div>
            <span>Clientes do WhatsApp</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant={showFollowUpFilter ? "default" : "outline"}
              size="sm"
              onClick={toggleFollowUpFilter}
              className="flex items-center gap-2 bg-transparent cursor-pointer"
              style={showFollowUpFilter ? { backgroundColor: "var(--primary)" } : undefined}
            >
              <Filter className="h-4 w-4" />
              Follow Up
            </Button>
            <Button
              variant={showAgendadoFilter ? "default" : "outline"}
              size="sm"
              onClick={toggleAgendadoFilter}
              className="flex items-center gap-2 bg-transparent cursor-pointer"
              style={showAgendadoFilter ? { backgroundColor: "var(--primary)" } : undefined}
            >
              <CalendarCheck className="h-4 w-4" />
              Agendados
            </Button>
            {hasAnyFilter && (
              <Button
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="flex items-center gap-2 bg-transparent cursor-pointer"
              >
                <X className="h-3 w-3" />
                Limpar
              </Button>
            )}
            <Badge variant="secondary">
              {filteredClientes.length} clientes
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-muted-foreground">Carregando clientes...</div>
          </div>
        ) : (
          <>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Interessado</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Agendado</TableHead>
                    <TableHead>Data Consulta</TableHead>
                    <TableHead>Profissional</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Follow Up</TableHead>
                    <TableHead className="text-right">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentClientes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                        Nenhum cliente encontrado
                      </TableCell>
                    </TableRow>
                  ) : (
                    currentClientes.map((cliente) => (
                      <TableRow key={cliente.id}>
                        <TableCell className="font-medium">{cliente.nome || "Sem nome"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Phone className="h-3 w-3 text-[var(--whatsapp-green)]" />
                            <span className="text-sm">{cliente.telefone || "Sem telefone"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={cliente.interessado ? "default" : "secondary"}>
                            {cliente.interessado ? "Sim" : "Nao"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-[130px] truncate" title={cliente.produto_interesse || ""}>
                            {cliente.produto_interesse || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <button
                            className="cursor-pointer"
                            onClick={() => handleToggleAgendado(cliente.id)}
                            title={cliente.agendado ? "Remover agendamento" : "Marcar como agendado"}
                          >
                            <Badge
                              variant={cliente.agendado ? "default" : "secondary"}
                              className={cliente.agendado ? "bg-purple-600 hover:bg-purple-700 text-white" : ""}
                            >
                              {cliente.agendado ? (
                                <span className="flex items-center gap-1">
                                  <CalendarCheck className="h-3 w-3" /> Sim
                                </span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  <CalendarX className="h-3 w-3" /> Nao
                                </span>
                              )}
                            </Badge>
                          </button>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm whitespace-nowrap">
                            {formatDateLocal(cliente.agendamento_data)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <InlineEditProfessional
                            value={cliente.professional_name}
                            clienteId={cliente.id}
                            onSave={handleSaveProfessional}
                          />
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={!cliente.trava ? "default" : "secondary"}
                            className={!cliente.trava ? "text-white" : "text-orange-500"}
                          >
                            {!cliente.trava ? "Ativo" : "Travado"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={cliente.follow_up > 1 ? "default" : "outline"}>{cliente.follow_up}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0 bg-transparent hover:bg-[var(--whatsapp-green)] hover:text-white cursor-pointer"
                              onClick={() => {
                                const phoneNumber = cliente.telefone?.replace(/\D/g, "")
                                if (phoneNumber) {
                                  const waLink = `https://wa.me/55${phoneNumber}`
                                  window.open(waLink, "_blank")
                                }
                              }}
                              title="Conversar no WhatsApp"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>

                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="outline" size="sm" className="h-8 w-8 p-0 bg-transparent cursor-pointer">
                                  {cliente.trava ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>{cliente.trava ? "Destravar" : "Travar"} conversa</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Tem certeza que deseja {cliente.trava ? "destravar" : "travar"} a conversa com{" "}
                                    {cliente.nome}?
                                    {cliente.trava
                                      ? " A automacao do WhatsApp voltara a funcionar normalmente."
                                      : " A automacao do WhatsApp sera pausada para este cliente."}
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleToggleConversation(cliente.id, cliente.nome)}>
                                    {cliente.trava ? "Destravar" : "Travar"}
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between space-x-2 py-4">
              <div className="text-sm text-muted-foreground">
                Mostrando {filteredClientes.length > 0 ? startIndex + 1 : 0} a{" "}
                {Math.min(endIndex, filteredClientes.length)} de {filteredClientes.length} clientes
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>

                <div className="flex items-center space-x-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber
                    if (totalPages <= 5) {
                      pageNumber = i + 1
                    } else if (currentPage <= 3) {
                      pageNumber = i + 1
                    } else if (currentPage >= totalPages - 2) {
                      pageNumber = totalPages - 4 + i
                    } else {
                      pageNumber = currentPage - 2 + i
                    }

                    return (
                      <Button
                        key={pageNumber}
                        variant={currentPage === pageNumber ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(pageNumber)}
                        className="h-8 w-8 p-0"
                      >
                        {pageNumber}
                      </Button>
                    )
                  })}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                >
                  Proxima
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
