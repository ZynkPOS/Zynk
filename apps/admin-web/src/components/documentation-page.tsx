"use client";

import { motion } from 'framer-motion';
import { Book, ExternalLink, FileText, Globe, Key } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function DocumentationPage() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-3">
        <div className="flex items-center justify-center gap-3">
          <Book className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">Documentação da API</h1>
        </div>
        <p className="text-muted-foreground">
          Visão geral simplificada. Para detalhes completos, consulte o arquivo openapi.yaml na raiz do projeto.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="surface-card border border-border/60">
          <CardContent className="p-4 text-center space-y-1">
            <Globe className="h-7 w-7 text-primary mx-auto mb-2" />
            <p className="font-semibold">Base URL</p>
            <p className="text-sm text-muted-foreground">https://api.zynkpos.com (produ&ccedil;&atilde;o)<br/>http://localhost:3000 (dev)</p>
          </CardContent>
        </Card>
        <Card className="surface-card border border-border/60">
          <CardContent className="p-4 text-center space-y-1">
            <Key className="h-7 w-7 text-success mx-auto mb-2" />
            <p className="font-semibold">Autenticação</p>
            <p className="text-sm text-muted-foreground">Bearer + 2FA (quando habilitado)</p>
          </CardContent>
        </Card>
        <Card className="surface-card border border-border/60">
          <CardContent className="p-4 text-center space-y-1">
            <FileText className="h-7 w-7 text-accent mx-auto mb-2" />
            <p className="font-semibold">Formato</p>
            <p className="text-sm text-muted-foreground">JSON (OpenAPI disponível em openapi.yaml)</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="licenses" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          <TabsTrigger value="licenses">Licenças</TabsTrigger>
          <TabsTrigger value="customers">Clientes</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
          <TabsTrigger value="sales">Vendas</TabsTrigger>
          <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
          <TabsTrigger value="security">Segurança</TabsTrigger>
        </TabsList>

        <TabsContent value="licenses">
          <Card>
            <CardHeader>
              <CardTitle>Licenças</CardTitle>
              <CardDescription>
                Atualize funcionalidades via PATCH /api/licenses/{'{'}id{'}'}. A rota /api/premium foi descontinuada (410).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="font-semibold mb-2">Atualizar features</p>
                  <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X PATCH "http://localhost:3000/api/licenses/LICENCA_ID" \
 -H "Content-Type: application/json" \
 -d '{
  "features": {"logs": true, "api_access": false}
}'`}</code></pre>
                </div>

                <div>
                  <p className="font-semibold mb-2">Validar licença (retorna features)</p>
                  <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X POST "http://localhost:3000/api/license/validate" \
 -H "Content-Type: application/json" \
 -d '{
  "lic": "<JWS-DA-LICENCA>",
  "fingerprint": "<FINGERPRINT-DO-DISPOSITIVO>"
}'`}</code></pre>
                </div>

                <div>
                  <p className="font-semibold mb-2">Heartbeat (sincroniza status/features)</p>
                  <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X POST "http://localhost:3000/api/activations/heartbeat" \
 -H "Content-Type: application/json" \
 -d '{
  "license_id": "LICENCA_ID",
  "fingerprint": "<FINGERPRINT-DO-DISPOSITIVO>",
  "app_version": "zynkpos"
}'`}</code></pre>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="customers">
          <Card>
            <CardHeader>
              <CardTitle>Clientes</CardTitle>
              <CardDescription>Listagem e manutenção básica.</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X GET "http://localhost:3000/api/customers?page=1"`}</code></pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Logs</CardTitle>
              <CardDescription>Consulta e inserção de logs administrativos.</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X GET "http://localhost:3000/api/logs?level=error"`}</code></pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sales">
          <Card>
            <CardHeader>
              <CardTitle>Vendas</CardTitle>
              <CardDescription>Registro unitário e em lote.</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X POST "http://localhost:3000/api/sales/register" \
-H "Content-Type: application/json" \
-d '{"store_id":"UUID","payment_method":"pix","items":[{"product_id":"UUID","qty":1,"unit_price":10}]}'`}</code></pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="webhooks">
          <Card>
            <CardHeader>
              <CardTitle>Webhooks</CardTitle>
              <CardDescription>Cadastro e teste de entrega.</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded text-sm overflow-x-auto"><code>{`curl -X GET "http://localhost:3000/api/webhooks?page=1"`}</code></pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle>Fluxo de 2FA</CardTitle>
              <CardDescription>Habilite a autenticação em duas etapas para usuários do painel.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
                <li>POST <code className="bg-muted px-1 rounded">/api/auth/2fa/setup</code> para gerar QR code e segredo.</li>
                <li>Usuário escaneia o QR no app autenticador (Google Authenticator, Authy...).</li>
                <li>POST <code className="bg-muted px-1 rounded">/api/auth/2fa/verify</code> passando o código de 6 dígitos.</li>
                <li>Após confirmado, o login exige o campo <code>twoFactorToken</code>.</li>
              </ol>
              <pre className="bg-muted p-4 rounded text-xs overflow-x-auto"><code>{`curl -X POST "http://localhost:3000/api/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "admin@zynkpos.com",
    "password": "admin123",
    "twoFactorToken": "123456"
  }'`}</code></pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="text-center py-6 border-t">
        <div className="flex items-center justify-center gap-4">
          <a className="inline-flex items-center text-sm" href="#"><ExternalLink className="h-4 w-4 mr-2" />GitHub</a>
          <a className="inline-flex items-center text-sm" href="#"><FileText className="h-4 w-4 mr-2" />Changelog</a>
        </div>
      </div>
    </div>
  );
}

// Página simplificada; conteúdo legado removido
