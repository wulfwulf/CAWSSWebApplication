export interface paths {
    "/api/admin/execution-environment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AdminExecutionEnvironmentDto"];
                        "application/json": components["schemas"]["AdminExecutionEnvironmentDto"];
                        "text/json": components["schemas"]["AdminExecutionEnvironmentDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/registry/images": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["RegistryImageDto"][];
                        "application/json": components["schemas"]["RegistryImageDto"][];
                        "text/json": components["schemas"]["RegistryImageDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/registry/images/{repository}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    repository: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/registry/credentials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["RegistryCredentialDto"];
                        "application/json": components["schemas"]["RegistryCredentialDto"];
                        "text/json": components["schemas"]["RegistryCredentialDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/registry/token": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: {
                    scope?: string[];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["RegistryTokenDto"];
                        "application/json": components["schemas"]["RegistryTokenDto"];
                        "text/json": components["schemas"]["RegistryTokenDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/registry/webhook": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["RegistryWebhookPayload"];
                    "text/json": components["schemas"]["RegistryWebhookPayload"];
                    "application/*+json": components["schemas"]["RegistryWebhookPayload"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/limits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WorkloadLimitsDto"];
                        "application/json": components["schemas"]["WorkloadLimitsDto"];
                        "text/json": components["schemas"]["WorkloadLimitsDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/estimate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["CreateWorkloadRequest"];
                    "text/json": components["schemas"]["CreateWorkloadRequest"];
                    "application/*+json": components["schemas"]["CreateWorkloadRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ExecutionPlanDto"];
                        "application/json": components["schemas"]["ExecutionPlanDto"];
                        "text/json": components["schemas"]["ExecutionPlanDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WorkloadDto"][];
                        "application/json": components["schemas"]["WorkloadDto"][];
                        "text/json": components["schemas"]["WorkloadDto"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["CreateWorkloadRequest"];
                    "text/json": components["schemas"]["CreateWorkloadRequest"];
                    "application/*+json": components["schemas"]["CreateWorkloadRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["CreateWorkloadResponse"];
                        "application/json": components["schemas"]["CreateWorkloadResponse"];
                        "text/json": components["schemas"]["CreateWorkloadResponse"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/memory-recommendation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query: {
                    workloadType: string;
                    vCpu: number;
                    width?: number;
                    height?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["MemoryRecommendationDto"];
                        "application/json": components["schemas"]["MemoryRecommendationDto"];
                        "text/json": components["schemas"]["MemoryRecommendationDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WorkloadDto"];
                        "application/json": components["schemas"]["WorkloadDto"];
                        "text/json": components["schemas"]["WorkloadDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/execution-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ExecutionPlanDto"];
                        "application/json": components["schemas"]["ExecutionPlanDto"];
                        "text/json": components["schemas"]["ExecutionPlanDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/execution-plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["ExecutionPlanDto"][];
                        "application/json": components["schemas"]["ExecutionPlanDto"][];
                        "text/json": components["schemas"]["ExecutionPlanDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WorkloadDto"];
                        "application/json": components["schemas"]["WorkloadDto"];
                        "text/json": components["schemas"]["WorkloadDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WorkloadDto"];
                        "application/json": components["schemas"]["WorkloadDto"];
                        "text/json": components["schemas"]["WorkloadDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/output": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/workloads/{id}/logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/access-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["AccessRequestDto"][];
                        "application/json": components["schemas"]["AccessRequestDto"][];
                        "text/json": components["schemas"]["AccessRequestDto"][];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/access-requests/{email}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    email: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/whitelist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WhitelistedEmailDto"][];
                        "application/json": components["schemas"]["WhitelistedEmailDto"][];
                        "text/json": components["schemas"]["WhitelistedEmailDto"][];
                    };
                };
            };
        };
        put?: never;
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["AddWhitelistedEmailRequest"];
                    "text/json": components["schemas"]["AddWhitelistedEmailRequest"];
                    "application/*+json": components["schemas"]["AddWhitelistedEmailRequest"];
                };
            };
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["WhitelistedEmailDto"];
                        "application/json": components["schemas"]["WhitelistedEmailDto"];
                        "text/json": components["schemas"]["WhitelistedEmailDto"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/whitelist/{email}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    email: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": components["schemas"]["UserDto"];
                        "application/json": components["schemas"]["UserDto"];
                        "text/json": components["schemas"]["UserDto"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OK */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AccessRequestDto: {
            email: string;
            /** Format: date-time */
            requestedAtUtc: string;
            /** Format: date-time */
            lastRequestedAtUtc: string;
        };
        ActiveWorkloadSummaryDto: {
            /** Format: uuid */
            workloadId: string;
            /** Format: uuid */
            userId: string;
            userEmail: string;
            name: string;
            workloadType: string;
            /** Format: int32 */
            vCpu: number;
            /** Format: int32 */
            ramMb: number;
            statusCode: string;
            statusText: null | string;
            /** Format: date-time */
            deadlineUtc: string;
        };
        AddWhitelistedEmailRequest: {
            email: string;
        };
        AdminExecutionEnvironmentDto: {
            /** Format: int32 */
            activeWorkloadCount: number;
            /** Format: int32 */
            totalVCpuAllocated: number;
            /** Format: int32 */
            totalRamMbAllocated: number;
            activeWorkloads: components["schemas"]["ActiveWorkloadSummaryDto"][];
        };
        CreateWorkloadRequest: {
            name: string;
            dockerImage: string;
            workloadType: string;
            /** Format: int32 */
            vCpu?: number;
            /** Format: int32 */
            ramMb?: number;
            /** Format: date-time */
            deadlineUtc: string;
            /** Format: int32 */
            epochs?: null | number;
            /** Format: int32 */
            datasetSizeSamples?: null | number;
            /** Format: double */
            durationSeconds?: null | number;
            /** Format: double */
            frameRate?: null | number;
            /** Format: int32 */
            width?: null | number;
            /** Format: int32 */
            height?: null | number;
            outputPath?: null | string;
        };
        CreateWorkloadResponse: {
            workload: components["schemas"]["WorkloadDto"];
            executionPlan: components["schemas"]["ExecutionPlanDto"];
        };
        ExecutionPlanDto: {
            /** Format: uuid */
            workloadId: string;
            planType: string;
            /** Format: int32 */
            estimatedRuntimeMinutes: null | number;
            /** Format: double */
            expectedPriceDkk: null | number;
            windows: components["schemas"]["ExecutionWindowDto"][];
            /** Format: date-time */
            createdAt: string;
        };
        ExecutionWindowDto: {
            /** Format: date-time */
            startUtc: string;
            /** Format: date-time */
            endUtc: string;
        };
        MemoryRecommendationDto: {
            /** Format: int32 */
            recommendedRamMb: null | number;
            /** Format: int32 */
            highestPeakMemoryMb: null | number;
            /** Format: int32 */
            comparableRuns: number;
        };
        RegistryCredentialDto: {
            registryUrl: string;
            username: string;
            password: string;
        };
        RegistryImageDto: {
            repository: string;
            tags: string[];
        };
        RegistryTokenDto: {
            token: string;
            access_token: string;
            /** Format: int32 */
            expires_in: number;
            /** Format: date-time */
            issued_at: string;
        };
        RegistryWebhookEvent: {
            action?: null | string;
            target?: null | components["schemas"]["RegistryWebhookTarget"];
        };
        RegistryWebhookPayload: {
            events?: null | components["schemas"]["RegistryWebhookEvent"][];
        };
        RegistryWebhookTarget: {
            repository?: null | string;
            tag?: null | string;
        };
        UserDto: {
            /** Format: uuid */
            id: string;
            email: string;
            role: string;
            /** Format: date-time */
            createdAt: string;
        };
        WhitelistedEmailDto: {
            email: string;
            /** Format: uuid */
            addedByAdminUserId: null | string;
            /** Format: date-time */
            createdAt: string;
        };
        WorkloadDto: {
            /** Format: uuid */
            id: string;
            name: string;
            dockerImage: string;
            workloadType: string;
            /** Format: int32 */
            vCpu: number;
            /** Format: int32 */
            ramMb: number;
            /** Format: date-time */
            deadlineUtc: string;
            /** Format: int32 */
            epochs: null | number;
            /** Format: int32 */
            datasetSizeSamples: null | number;
            /** Format: double */
            durationSeconds: null | number;
            /** Format: double */
            frameRate: null | number;
            /** Format: int32 */
            width: null | number;
            /** Format: int32 */
            height: null | number;
            statusCode: string;
            statusText: null | string;
            /** Format: date-time */
            createdAt: string;
            userEmail?: null | string;
            /** Format: date-time */
            firstRunningAtUtc?: null | string;
            /** @default /data/output */
            outputPath: string;
            /** Format: int32 */
            peakMemoryMb?: null | number;
            /** @default false */
            memoryBound: boolean;
            /** Format: double */
            cpuSeconds?: null | number;
            /** Format: double */
            energyWh?: null | number;
        };
        WorkloadLimitsDto: {
            /** Format: int32 */
            maxVCpu: number;
            /** Format: int32 */
            maxRamMb: number;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
