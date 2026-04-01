"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  MessageCircle,
  MessageSquareCode as MessageSquareCheck,
  Clock,
  MessageSquareX,
  Phone,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
} from "lucide-react"
import { getClientes, type Cliente } from "@/lib/supabase"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts"
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  addDays,
  addWeeks,
  addMonths,
  addYears,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  format,
  eachDayOfInterval,
  eachWeekOfInterval,
  eachMonthOfInterval,
  isWithinInterval,
  isSameDay,
  isSameWeek,
  isSameMonth,
} from "date-fns"
import { ptBR } from "date-fns/locale"

type MetricKey = "totalLeads" | "interestedLeads" | "newLeads" | "conversasTravadas" | "agendados"
type PeriodType = "diario" | "semanal" | "mensal" | "anual"

const calculateMetrics = (clientes: Cliente[]) => {
  const totalLeads = clientes.length
  const interestedLeads = clientes.filter((c) => c.interessado).length
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
  const newLeads = clientes.filter((c) => new Date(c.created_at) >= sevenDaysAgo).length
  const conversasTravadas = clientes.filter((c) => c.trava).length
  const agendados = clientes.filter((c) => c.agendado).length

  return { totalLeads, interestedLeads, newLeads, conversasTravadas, agendados }
}

function filterByMetric(clientes: Cliente[], metric: MetricKey): Cliente[] {
  switch (metric) {
    case "totalLeads":
      return clientes
    case "interestedLeads":
      return clientes.filter((c) => c.interessado)
    case "newLeads":
      return clientes
    case "conversasTravadas":
      return clientes.filter((c) => c.trava)
    case "agendados":
      return clientes.filter((c) => c.agendado)
  }
}

function getDateField(cliente: Cliente, metric: MetricKey): Date {
  if (metric === "agendados" && cliente.agendamento_data) {
    return new Date(cliente.agendamento_data)
  }
  return new Date(cliente.created_at)
}

function buildChartData(
  clientes: Cliente[],
  metric: MetricKey,
  period: PeriodType,
  referenceDate: Date
) {
  const filtered = filterByMetric(clientes, metric)

  if (period === "diario") {
    const dayStart = startOfDay(referenceDate)
    const dayEnd = endOfDay(referenceDate)
    const hours = Array.from({ length: 24 }, (_, i) => i)
    return hours.map((h) => {
      const count = filtered.filter((c) => {
        const d = getDateField(c, metric)
        return d >= dayStart && d <= dayEnd && d.getHours() === h
      }).length
      return { label: `${String(h).padStart(2, "0")}h`, value: count }
    })
  }

  if (period === "semanal") {
    const weekStart = startOfWeek(referenceDate, { weekStartsOn: 1 })
    const weekEnd = endOfWeek(referenceDate, { weekStartsOn: 1 })
    const days = eachDayOfInterval({ start: weekStart, end: weekEnd })
    return days.map((day) => {
      const count = filtered.filter((c) => isSameDay(getDateField(c, metric), day)).length
      return {
        label: format(day, "EEE dd", { locale: ptBR }),
        value: count,
      }
    })
  }

  if (period === "mensal") {
    const monthStart = startOfMonth(referenceDate)
    const monthEnd = endOfMonth(referenceDate)
    const weeks = eachWeekOfInterval({ start: monthStart, end: monthEnd }, { weekStartsOn: 1 })
    return weeks.map((weekStart, i) => {
      const wEnd = endOfWeek(weekStart, { weekStartsOn: 1 })
      const count = filtered.filter((c) => {
        const d = getDateField(c, metric)
        return d >= weekStart && d <= wEnd && d >= monthStart && d <= monthEnd
      }).length
      return {
        label: `Sem ${i + 1}`,
        value: count,
      }
    })
  }

  // anual
  const yearStart = startOfYear(referenceDate)
  const yearEnd = endOfYear(referenceDate)
  const months = eachMonthOfInterval({ start: yearStart, end: yearEnd })
  return months.map((month) => {
    const count = filtered.filter((c) => {
      const d = getDateField(c, metric)
      return isSameMonth(d, month)
    }).length
    return {
      label: format(month, "MMM", { locale: ptBR }),
      value: count,
    }
  })
}

function navigateDate(date: Date, period: PeriodType, direction: number): Date {
  switch (period) {
    case "diario":
      return direction > 0 ? addDays(date, 1) : subDays(date, 1)
    case "semanal":
      return direction > 0 ? addWeeks(date, 1) : subWeeks(date, 1)
    case "mensal":
      return direction > 0 ? addMonths(date, 1) : subMonths(date, 1)
    case "anual":
      return direction > 0 ? addYears(date, 1) : subYears(date, 1)
  }
}

function getPeriodLabel(date: Date, period: PeriodType): string {
  switch (period) {
    case "diario":
      return format(date, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })
    case "semanal": {
      const ws = startOfWeek(date, { weekStartsOn: 1 })
      const we = endOfWeek(date, { weekStartsOn: 1 })
      return `${format(ws, "dd/MM")} - ${format(we, "dd/MM/yyyy")}`
    }
    case "mensal":
      return format(date, "MMMM 'de' yyyy", { locale: ptBR })
    case "anual":
      return format(date, "yyyy")
  }
}

const metricConfig: Record<MetricKey, { title: string; color: string; borderColor: string; icon: any; subtitle: string }> = {
  totalLeads: {
    title: "Total de Leads",
    color: "var(--whatsapp-green)",
    borderColor: "border-l-[var(--whatsapp-green)]",
    icon: Phone,
    subtitle: "Contatos no WhatsApp",
  },
  interestedLeads: {
    title: "Leads Interessados",
    color: "#22c55e",
    borderColor: "border-l-green-500",
    icon: MessageSquareCheck,
    subtitle: "Responderam positivamente",
  },
  newLeads: {
    title: "Novos (7 dias)",
    color: "#3b82f6",
    borderColor: "border-l-blue-500",
    icon: Clock,
    subtitle: "Novos contatos esta semana",
  },
  conversasTravadas: {
    title: "Conversas Travadas",
    color: "#ef4444",
    borderColor: "border-l-red-500",
    icon: MessageSquareX,
    subtitle: "Conversas pausadas/travadas",
  },
  agendados: {
    title: "Agendados",
    color: "#a855f7",
    borderColor: "border-l-purple-500",
    icon: CalendarCheck,
    subtitle: "Consultas agendadas",
  },
}

const periods: { key: PeriodType; label: string }[] = [
  { key: "diario", label: "Diario" },
  { key: "semanal", label: "Semanal" },
  { key: "mensal", label: "Mensal" },
  { key: "anual", label: "Anual" },
]

function MetricChart({
  clientes,
  metric,
}: {
  clientes: Cliente[]
  metric: MetricKey
}) {
  const [period, setPeriod] = useState<PeriodType>("semanal")
  const [refDate, setRefDate] = useState(new Date())
  const config = metricConfig[metric]

  const data = useMemo(
    () => buildChartData(clientes, metric, period, refDate),
    [clientes, metric, period, refDate]
  )

  const total = data.reduce((s, d) => s + d.value, 0)

  return (
    <Card className="mt-4 border-t-2" style={{ borderTopColor: config.color }}>
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-base">{config.title} - Grafico</CardTitle>
          <div className="flex items-center gap-1">
            {periods.map((p) => (
              <Button
                key={p.key}
                variant={period === p.key ? "default" : "outline"}
                size="sm"
                className="text-xs h-7 px-2 cursor-pointer"
                onClick={() => {
                  setPeriod(p.key)
                  setRefDate(new Date())
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 cursor-pointer"
            onClick={() => setRefDate(navigateDate(refDate, period, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground capitalize">
            {getPeriodLabel(refDate, period)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 cursor-pointer"
            onClick={() => setRefDate(navigateDate(refDate, period, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-xs text-muted-foreground mb-2">
          Total no periodo: <span className="font-semibold text-foreground">{total}</span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {period === "diario" ? (
              <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    color: "var(--foreground)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={config.color}
                  fill={config.color}
                  fillOpacity={0.15}
                  strokeWidth={2}
                  name="Quantidade"
                />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    color: "var(--foreground)",
                  }}
                />
                <Bar dataKey="value" fill={config.color} radius={[4, 4, 0, 0]} name="Quantidade" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardMetrics() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(false)
  const [activeChart, setActiveChart] = useState<MetricKey | null>(null)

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

  const metrics = calculateMetrics(clientes)

  const metricValues: Record<MetricKey, number> = {
    totalLeads: metrics.totalLeads,
    interestedLeads: metrics.interestedLeads,
    newLeads: metrics.newLeads,
    conversasTravadas: metrics.conversasTravadas,
    agendados: metrics.agendados,
  }

  const cardKeys: MetricKey[] = ["totalLeads", "interestedLeads", "newLeads", "conversasTravadas", "agendados"]

  const textColorMap: Record<MetricKey, string> = {
    totalLeads: "",
    interestedLeads: "text-green-500",
    newLeads: "text-blue-500",
    conversasTravadas: "text-red-500",
    agendados: "text-purple-500",
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[var(--whatsapp-green)] text-white">
          <MessageCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Dashboard WhatsApp</h2>
          <p className="text-muted-foreground">Acompanhe o atendimento</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {cardKeys.map((key) => {
          const cfg = metricConfig[key]
          const Icon = cfg.icon
          const isActive = activeChart === key
          return (
            <Card
              key={key}
              className={`border-l-4 ${cfg.borderColor} cursor-pointer transition-all hover:scale-[1.02] ${
                isActive ? "ring-2 ring-offset-2 ring-offset-background" : ""
              }`}
              style={isActive ? { ringColor: cfg.color } : undefined}
              onClick={() => setActiveChart(isActive ? null : key)}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{cfg.title}</CardTitle>
                <Icon className="h-4 w-4" style={{ color: cfg.color }} />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${textColorMap[key]}`}>
                  {loading ? "..." : metricValues[key].toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">{cfg.subtitle}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {activeChart && (
        <MetricChart clientes={clientes} metric={activeChart} />
      )}
    </div>
  )
}
