package com.ooad.charity.persistence;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import java.util.Optional;

/**
 * DB «abstract» — Lớp trừu tượng tầng Persistence (Architecture Handbook Mục 2.3.2).
 * Cài đặt sẵn 4 thao tác CRUD dùng chung (protected) thông qua ORM Framework (Hibernate/JPA).
 */
public abstract class DB {

    @PersistenceContext
    protected EntityManager entityManager;

    protected <T> T create(T entity) {
        entityManager.persist(entity);
        return entity;
    }

    protected <T, ID> Optional<T> retrieve(Class<T> entityClass, ID id) {
        return Optional.ofNullable(entityManager.find(entityClass, id));
    }

    protected <T> T update(T entity) {
        return entityManager.merge(entity);
    }

    protected <T> void delete(T entity) {
        entityManager.remove(entityManager.contains(entity) ? entity : entityManager.merge(entity));
    }
}
