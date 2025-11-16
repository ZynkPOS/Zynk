import { z } from 'zod';

// Schemas básicos reutilizáveis
export const EmailSchema = z
  .string()
  .email('Email inválido')
  .min(1, 'Email é obrigatório')
  .max(254, 'Email muito longo')
  .transform(email => email.toLowerCase().trim());

export const PasswordSchema = z
  .string()
  .min(6, 'Senha deve ter pelo menos 6 caracteres')
  .max(100, 'Senha muito longa')
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Senha deve conter pelo menos uma letra minúscula, uma maiúscula e um número');

export const PhoneSchema = z
  .string()
  .regex(/^\(\d{2}\)\s\d{4,5}-\d{4}$/, 'Telefone deve estar no formato (XX) XXXXX-XXXX')
  .optional();

export const CPFSchema = z
  .string()
  .regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'CPF deve estar no formato XXX.XXX.XXX-XX')
  .refine(cpf => {
    // Validação básica de CPF
    const numbers = cpf.replace(/\D/g, '');
    return numbers.length === 11 && !/^(\d)\1{10}$/.test(numbers);
  }, 'CPF inválido')
  .optional();

export const CNPJSchema = z
  .string()
  .regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'CNPJ deve estar no formato XX.XXX.XXX/XXXX-XX')
  .optional();

export const IDSchema = z
  .string()
  .min(1, 'ID é obrigatório');

export const DateSchema = z
  .string()
  .refine(date => !isNaN(Date.parse(date)), 'Data inválida')
  .or(z.date());

export const MoneySchema = z
  .number()
  .min(0, 'Valor deve ser positivo')
  .max(999999999.99, 'Valor muito alto');

export const PaginationSchema = z.object({
  page: z.coerce.number().min(1, 'Página deve ser maior que 0').default(1),
  limit: z.coerce.number().min(1, 'Limite deve ser maior que 0').max(100, 'Limite máximo é 100').default(10),
});

// Schemas de autenticação
export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Senha é obrigatória').max(100, 'Senha muito longa'),
  twoFactorToken: z.string().length(6, 'Código 2FA deve ter 6 dígitos').optional(),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Senha atual é obrigatória'),
  newPassword: PasswordSchema,
  confirmPassword: z.string().min(1, 'Confirmação de senha é obrigatória')
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"]
});

// Schemas de usuário
export const CreateUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  email: EmailSchema,
  password: PasswordSchema,
  role: z.enum(['administrator', 'manager', 'user'], {
    errorMap: () => ({ message: 'Papel deve ser administrator, manager ou user' })
  }),
  phone: PhoneSchema,
});

export const UpdateUserSchema = CreateUserSchema.partial().omit({ password: true });

export const UpdateProfileSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  phone: PhoneSchema,
});

// Schemas de cliente
export const CreateCustomerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  email: EmailSchema,
  phone: PhoneSchema,
  cpf: CPFSchema,
  cnpj: CNPJSchema,
  address: z.object({
    street: z.string().max(200, 'Endereço muito longo').optional(),
    number: z.string().max(20, 'Número muito longo').optional(),
    complement: z.string().max(100, 'Complemento muito longo').optional(),
    neighborhood: z.string().max(100, 'Bairro muito longo').optional(),
    city: z.string().max(100, 'Cidade muito longa').optional(),
    state: z.string().length(2, 'Estado deve ter 2 caracteres').optional(),
    zipCode: z.string().regex(/^\d{5}-\d{3}$/, 'CEP deve estar no formato XXXXX-XXX').optional(),
  }).optional(),
  notes: z.string().max(1000, 'Observações muito longas').optional(),
});

export const UpdateCustomerSchema = CreateCustomerSchema.partial();

export const CustomerQuerySchema = z.object({
  search: z.string().max(100, 'Busca muito longa').optional(),
  status: z.enum(['active', 'inactive', 'all']).default('all'),
  ...PaginationSchema.shape,
});

// Schemas de licença
const BaseLicenseSchema = z.object({
  customerId: IDSchema,
  plan: z.enum(['basic', 'standard', 'premium', 'enterprise'], {
    errorMap: () => ({ message: 'Plano deve ser basic, standard, premium ou enterprise' })
  }),
  validFrom: DateSchema,
  validUntil: DateSchema,
  maxDevices: z.number().min(1, 'Deve permitir pelo menos 1 dispositivo').max(100, 'Máximo 100 dispositivos'),
  // Campos opcionais que o frontend pode enviar mas não são salvos no banco
  price: MoneySchema.optional(),
  discount: z.number().min(0).max(100).default(0).optional(),
  features: z.record(z.boolean()).default({}).optional(),
  notes: z.string().max(1000).optional(),
});

export const CreateLicenseSchema = BaseLicenseSchema.refine(data => {
  const from = new Date(data.validFrom);
  const until = new Date(data.validUntil);
  return from < until;
}, {
  message: "Data de fim deve ser posterior à data de início",
  path: ["validUntil"]
});

export const UpdateLicenseSchema = BaseLicenseSchema.partial().refine(data => {
  if (data.validFrom && data.validUntil) {
    const from = new Date(data.validFrom);
    const until = new Date(data.validUntil);
    return from < until;
  }
  return true;
}, {
  message: "Data de fim deve ser posterior à data de início",
  path: ["validUntil"]
});

export const LicenseQuerySchema = z.object({
  search: z.string().max(100, 'Busca muito longa').optional(),
  status: z.enum(['active', 'expired', 'pending', 'cancelled', 'all']).default('all'),
  plan: z.enum(['basic', 'standard', 'premium', 'enterprise', 'all']).default('all'),
  customerId: IDSchema.optional(),
  ...PaginationSchema.shape,
});

// Schemas de produto
export const CreateProductSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  description: z.string().max(1000, 'Descrição muito longa').optional(),
  price: MoneySchema,
  category: z.string().min(1, 'Categoria é obrigatória').max(50, 'Categoria muito longa'),
  sku: z.string().min(1, 'SKU é obrigatório').max(50, 'SKU muito longo'),
  stock: z.number().min(0, 'Estoque deve ser positivo').optional(),
  isActive: z.boolean().default(true),
});

export const UpdateProductSchema = CreateProductSchema.partial();

export const ProductQuerySchema = z.object({
  search: z.string().max(100, 'Busca muito longa').optional(),
  category: z.string().max(50, 'Categoria muito longa').optional(),
  status: z.enum(['active', 'inactive', 'all']).default('all'),
  ...PaginationSchema.shape,
});

// Schemas de relatório
export const ReportQuerySchema = z.object({
  startDate: DateSchema,
  endDate: DateSchema,
  type: z.enum(['sales', 'licenses', 'customers', 'revenue']),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
  customerId: IDSchema.optional(),
}).refine(data => {
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  return start <= end;
}, {
  message: "Data de fim deve ser posterior ou igual à data de início",
  path: ["endDate"]
});

// Schema de configurações
export const SettingsSchema = z.object({
  company: z.object({
    name: z.string().min(2, 'Nome da empresa deve ter pelo menos 2 caracteres').max(100),
    cnpj: CNPJSchema,
    phone: PhoneSchema,
    email: EmailSchema,
    address: z.string().max(200, 'Endereço muito longo').optional(),
  }),
  notifications: z.object({
    emailEnabled: z.boolean().default(true),
    licenseExpiry: z.boolean().default(true),
    lowStock: z.boolean().default(true),
    newCustomer: z.boolean().default(false),
  }),
  system: z.object({
    timezone: z.string().default('America/Sao_Paulo'),
    currency: z.string().length(3, 'Moeda deve ter 3 caracteres').default('BRL'),
    dateFormat: z.enum(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']).default('DD/MM/YYYY'),
    backupEnabled: z.boolean().default(true),
    logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  }),
});

// Tipos TypeScript derivados dos schemas
export type LoginData = z.infer<typeof LoginSchema>;
export type ChangePasswordData = z.infer<typeof ChangePasswordSchema>;
export type CreateUserData = z.infer<typeof CreateUserSchema>;
export type UpdateUserData = z.infer<typeof UpdateUserSchema>;
export type UpdateProfileData = z.infer<typeof UpdateProfileSchema>;
export type CreateCustomerData = z.infer<typeof CreateCustomerSchema>;
export type UpdateCustomerData = z.infer<typeof UpdateCustomerSchema>;
export type CustomerQueryData = z.infer<typeof CustomerQuerySchema>;
export type CreateLicenseData = z.infer<typeof CreateLicenseSchema>;
export type UpdateLicenseData = z.infer<typeof UpdateLicenseSchema>;
export type LicenseQueryData = z.infer<typeof LicenseQuerySchema>;
export type CreateProductData = z.infer<typeof CreateProductSchema>;
export type UpdateProductData = z.infer<typeof UpdateProductSchema>;
export type ProductQueryData = z.infer<typeof ProductQuerySchema>;
export type ReportQueryData = z.infer<typeof ReportQuerySchema>;
export type SettingsData = z.infer<typeof SettingsSchema>;
export type PaginationData = z.infer<typeof PaginationSchema>;