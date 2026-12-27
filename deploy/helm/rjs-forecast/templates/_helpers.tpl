{{/*
Nom court du chart.
*/}}
{{- define "rjs-forecast.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Nom complet de la release.
*/}}
{{- define "rjs-forecast.fullname" -}}
{{- if .Values.fullnameOverride -}}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- $name := default .Chart.Name .Values.nameOverride -}}
{{- if contains $name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}
{{- end -}}

{{/*
Version du chart.
*/}}
{{- define "rjs-forecast.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Labels standards Kubernetes.
*/}}
{{- define "rjs-forecast.labels" -}}
helm.sh/chart: {{ include "rjs-forecast.chart" . }}
app.kubernetes.io/name: {{ include "rjs-forecast.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}

{{/*
Sélecteurs par composant (api | site).
*/}}
{{- define "rjs-forecast.selectorLabels" -}}
app.kubernetes.io/name: {{ include "rjs-forecast.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end -}}
