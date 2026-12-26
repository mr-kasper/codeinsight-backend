# ==========================================
# 1. BUILD MAVEN - Java 17
# ==========================================
FROM maven:3.9.11-eclipse-temurin-17 AS build

WORKDIR /build

COPY pom.xml .
COPY src ./src

RUN mvn -B clean package -DskipTests


# ==========================================
# 2. RUNTIME - WildFly 41 / Java 21
# ==========================================
FROM quay.io/wildfly/wildfly-ee-10:41.0.1.Final-1-jdk21

USER 0

# Installer Git et curl
RUN microdnf install -y git curl \
    && microdnf clean all

# Installer le pilote PostgreSQL comme module WildFly
RUN mkdir -p /opt/jboss/wildfly/modules/org/postgresql/main

RUN curl -fsSL \
    https://repo1.maven.org/maven2/org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar \
    -o /opt/jboss/wildfly/modules/org/postgresql/main/postgresql-42.7.4.jar

COPY wildfly/postgresql-module.xml \
    /opt/jboss/wildfly/modules/org/postgresql/main/module.xml

RUN chown -R jboss:root \
    /opt/jboss/wildfly/modules/org/postgresql

# Configurer la datasource JNDI
COPY wildfly/configure.cli /tmp/configure.cli

RUN chown jboss:root /tmp/configure.cli

# Maven : requis à l'exécution pour analyser les projets (PMD, SpotBugs)
COPY --from=build /usr/share/maven /usr/share/maven
RUN ln -s /usr/share/maven/bin/mvn /usr/local/bin/mvn \
    && mkdir -p /opt/jboss/.m2 \
    && chown jboss:root /opt/jboss/.m2

USER jboss

RUN /opt/jboss/wildfly/bin/jboss-cli.sh \
    --file=/tmp/configure.cli \
    && rm /tmp/configure.cli

# Déployer le WAR construit par Maven
COPY --from=build \
    --chown=jboss:root \
    /build/target/codeinsight-ai.war \
    /opt/jboss/wildfly/standalone/deployments/codeinsight-ai.war

# Port Render
EXPOSE 8080

# Démarrage WildFly sur le port fourni par Render
CMD ["/bin/sh", "-c", "exec /opt/jboss/wildfly/bin/standalone.sh -b 0.0.0.0 -Djboss.http.port=${PORT:-8080}"]
