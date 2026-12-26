import { z } from 'zod';

// These will be read when the client is instantiated (after .env is loaded)
const getOpenRouterApiKey = () => process.env.OPENROUTER_API_KEY;
const getOpenRouterModel = () => process.env.OPENROUTER_MODEL || 'google/gemini-pro-1.5';

export interface FunctionCall {
  name: string;
  args: Record<string, any>;
}

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: z.ZodSchema;
}

interface OpenRouterResponse {
  choices: Array<{
    message: {
      role: string;
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
    finish_reason: string;
  }>;
}

export class OpenRouterClient {
  private apiKey: string;
  private model: string;

  constructor() {
    const apiKey = getOpenRouterApiKey();
    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY is required. Please set it in your .env file');
    }
    this.apiKey = apiKey;
    this.model = getOpenRouterModel();
  }

  private zodSchemaToJSONSchema(schema: z.ZodSchema): any {
    // Convert Zod schema to JSON Schema format for OpenRouter
    // Handle ZodObject
    if (schema instanceof z.ZodObject) {
      const shape = schema.shape;
      const properties: Record<string, any> = {};
      const required: string[] = [];

      for (const [key, value] of Object.entries(shape)) {
        const zodType = value as z.ZodTypeAny;
        const def = zodType._def;

        // Check if optional
        const isOptional = def.typeName === 'ZodOptional';
        const innerType = isOptional ? def.innerType : zodType;

        // Get the actual type
        const actualDef = innerType._def;
        const typeName = actualDef.typeName;

        let propertySchema: any = {};

        if (typeName === 'ZodString') {
          propertySchema = { type: 'string' };
          if (actualDef.description) {
            propertySchema.description = actualDef.description;
          }
        } else if (typeName === 'ZodNumber') {
          propertySchema = { type: 'number' };
          if (actualDef.description) {
            propertySchema.description = actualDef.description;
          }
        } else if (typeName === 'ZodBoolean') {
          propertySchema = { type: 'boolean' };
        } else if (typeName === 'ZodArray') {
          const itemType = actualDef.type?._def;
          if (itemType?.typeName === 'ZodString') {
            propertySchema = { type: 'array', items: { type: 'string' } };
          } else {
            propertySchema = { type: 'array', items: { type: 'string' } };
          }
        } else if (typeName === 'ZodEnum') {
          propertySchema = { type: 'string', enum: actualDef.values };
        } else {
          // Default to string for unknown types
          propertySchema = { type: 'string' };
        }

        properties[key] = propertySchema;

        // Add to required if not optional
        if (!isOptional) {
          required.push(key);
        }
      }

      return {
        type: 'object',
        properties,
        ...(required.length > 0 && { required }),
      };
    }

    // Fallback for non-object schemas
    return { type: 'object', properties: {} };
  }

  async chat(
    messages: OpenRouterMessage[],
    tools?: ToolDefinition[],
    systemPrompt?: string
  ): Promise<{
    text: string;
    functionCall?: FunctionCall;
  }> {
    try {
      // Build messages array
      const apiMessages: any[] = [];

      // Add system message if provided
      if (systemPrompt) {
        apiMessages.push({
          role: 'system',
          content: systemPrompt,
        });
      }

      // Add conversation messages
      apiMessages.push(...messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })));

      // Prepare tools/functions for OpenRouter
      const functions = tools?.map((tool) => ({
        type: 'function' as const,
        function: {
          name: tool.name,
          description: tool.description,
          parameters: this.zodSchemaToJSONSchema(tool.parameters),
        },
      }));

      const requestBody: any = {
        model: this.model,
        messages: apiMessages,
      };

      // Add tools if provided
      if (functions && functions.length > 0) {
        requestBody.tools = functions;
        requestBody.tool_choice = 'auto'; // Let the model decide when to use tools
      }

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:3000',
          'X-Title': 'Wellsy Backend',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenRouter API error:', response.status, errorText);
        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json() as OpenRouterResponse;

      if (!data.choices || data.choices.length === 0) {
        throw new Error('No response from OpenRouter');
      }

      const choice = data.choices[0];
      const message = choice.message;

      // Extract function call if present
      let functionCall: FunctionCall | undefined;
      if (message.tool_calls && message.tool_calls.length > 0) {
        const toolCall = message.tool_calls[0];
        try {
          functionCall = {
            name: toolCall.function.name,
            args: JSON.parse(toolCall.function.arguments),
          };
        } catch (e) {
          console.error('Failed to parse function call arguments:', e);
        }
      }

      return {
        text: message.content || '',
        functionCall,
      };
    } catch (error) {
      console.error('OpenRouter API error:', error);
      throw new Error(`Failed to generate response from OpenRouter: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async chatWithFunctionCalling(
    messages: OpenRouterMessage[],
    tools: ToolDefinition[],
    systemPrompt?: string
  ): Promise<{
    text: string;
    functionCall?: FunctionCall;
  }> {
    return this.chat(messages, tools, systemPrompt);
  }
}

// Lazy initialization to ensure .env is loaded first
let _openRouterClient: OpenRouterClient | null = null;

export const getOpenRouterClient = (): OpenRouterClient => {
  if (!_openRouterClient) {
    _openRouterClient = new OpenRouterClient();
  }
  return _openRouterClient;
};
